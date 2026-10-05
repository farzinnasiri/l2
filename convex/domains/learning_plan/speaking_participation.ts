import type { SpeakingTranscriptFragment } from "../speaking/model";

const MAX_CREDITABLE_INTERACTION_GAP_MS = 30_000;
const MAX_CREDITABLE_FRAGMENT_MS = 30_000;
const MIN_INTERACTION_MS = 30_000;
const FULL_CREDIT_INTERACTION_MS = 240_000;
const MIN_ACTIVITY_CREDITS = 0.75;
export const IMPORTED_SPEAKING_ACTIVITY_CREDITS = MIN_ACTIVITY_CREDITS;
const MAX_ACTIVITY_CREDITS = 2.5;
const MIN_LEARNER_SPEECH_MS = 4_000;
const MIN_MEANINGFUL_GROUPS = 3;
const MIN_MEANINGFUL_WORDS = 8;
const FILLERS = new Set(["ah", "eh", "ehm", "hm", "hmm", "mm", "mmm", "uh", "uhm", "um"]);

type TranscriptGroup = {
  speaker: SpeakingTranscriptFragment["speaker"];
  text: string;
  startMs: number;
  endMs: number;
};

function trustedFragments(fragments: SpeakingTranscriptFragment[]) {
  const seen = new Set<string>();
  return [...fragments]
    .sort((left, right) => left.receiverSequence - right.receiverSequence)
    .filter((fragment) => {
      if (
        seen.has(fragment.eventId)
        || !Number.isFinite(fragment.startMs)
        || !Number.isFinite(fragment.endMs)
        || fragment.startMs < 0
        || fragment.endMs < fragment.startMs
      ) return false;
      seen.add(fragment.eventId);
      return true;
    });
}

function transcriptGroups(fragments: SpeakingTranscriptFragment[]) {
  const groups: TranscriptGroup[] = [];
  for (const fragment of fragments) {
    const current = groups.at(-1);
    if (current?.speaker === fragment.speaker) {
      current.text += fragment.delta;
      current.startMs = Math.min(current.startMs, fragment.startMs);
      current.endMs = Math.max(current.endMs, fragment.endMs);
      continue;
    }
    groups.push({
      speaker: fragment.speaker,
      text: fragment.delta,
      startMs: fragment.startMs,
      endMs: fragment.endMs,
    });
  }
  return groups;
}

function meaningfulWords(text: string) {
  return (text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => !FILLERS.has(word));
}

function observedInteractionMs(fragments: SpeakingTranscriptFragment[]) {
  const intervals = fragments
    .map((fragment) => ({
      start: fragment.startMs,
      end: Math.min(fragment.endMs, fragment.startMs + MAX_CREDITABLE_FRAGMENT_MS),
    }))
    .sort((left, right) => left.start - right.start || left.end - right.end);
  const first = intervals[0];
  if (!first) return 0;
  let observed = Math.max(0, first.end - first.start);
  let end = first.end;
  for (const interval of intervals.slice(1)) {
    if (interval.start <= end) {
      observed += Math.max(0, interval.end - end);
    } else {
      observed += Math.min(interval.start - end, MAX_CREDITABLE_INTERACTION_GAP_MS);
      observed += Math.max(0, interval.end - interval.start);
    }
    end = Math.max(end, interval.end);
  }
  return observed;
}

export function speakingActivityCredits(observedInteractionMs: number) {
  if (observedInteractionMs < MIN_INTERACTION_MS) return 0;
  const progress = Math.min(
    1,
    (observedInteractionMs - MIN_INTERACTION_MS)
      / (FULL_CREDIT_INTERACTION_MS - MIN_INTERACTION_MS),
  );
  return Math.round(
    (MIN_ACTIVITY_CREDITS
      + progress * (MAX_ACTIVITY_CREDITS - MIN_ACTIVITY_CREDITS)) * 100,
  ) / 100;
}

export function speakingActivityParticipation(input: {
  mode: "open_conversation" | "planned_practice";
  hasLinkedActivity: boolean;
  transcriptComplete: boolean;
  fragments: SpeakingTranscriptFragment[];
  source?: "external";
}) {
  const fragments = trustedFragments(input.fragments);
  const learnerGroups = transcriptGroups(fragments)
    .filter((group) => group.speaker === "learner")
    .map((group) => ({ ...group, words: meaningfulWords(group.text) }))
    .filter((group) => group.words.length > 0);
  const meaningfulGroups = learnerGroups.filter((group) =>
    group.words.length >= 2
    && group.words.join("").length >= 6
  );
  const meaningfulWordsTotal = meaningfulGroups.reduce(
    (total, group) => total + group.words.length,
    0,
  );
  const learnerSpeechMs = meaningfulGroups.reduce(
    (total, group) => total + Math.min(
      MAX_CREDITABLE_FRAGMENT_MS,
      Math.max(0, group.endMs - group.startMs),
    ),
    0,
  );
  const observedMs = observedInteractionMs(fragments);
  return {
    qualifies: (input.source === "external" || input.mode === "open_conversation" || input.hasLinkedActivity)
      && input.transcriptComplete
      && meaningfulGroups.length >= MIN_MEANINGFUL_GROUPS
      && meaningfulWordsTotal >= MIN_MEANINGFUL_WORDS
      && (input.source === "external"
        || (learnerSpeechMs >= MIN_LEARNER_SPEECH_MS && observedMs >= MIN_INTERACTION_MS)),
    meaningfulGroups: meaningfulGroups.length,
    meaningfulWords: meaningfulWordsTotal,
    learnerSpeechMs,
    observedInteractionMs: observedMs,
  };
}
