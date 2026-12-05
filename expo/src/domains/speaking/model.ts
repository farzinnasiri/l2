export type SpeakingVoice = "meridian" | "gleam";
export type SpeakingHelpIntent = "slower" | "repeat" | "help_me_start" | "continue";

export function formatSpeakingDuration(seconds: number) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  const remainder = Math.floor(Math.max(0, seconds) % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export type CaptionFragment = {
  speaker: "learner" | "l2";
  eventId: string;
  delta: string;
  startMs: number;
  endMs: number;
  receiverSequence: number;
};

export type CaptionBlock = {
  id: string;
  speaker: CaptionFragment["speaker"];
  text: string;
  startMs: number;
  endMs: number;
  fragments: CaptionFragment[];
};

export function groupCaptionFragments(
  fragments: readonly CaptionFragment[],
  gapThresholdMs = 1_200,
): CaptionBlock[] {
  const ordered = [...fragments].sort((left, right) =>
    left.receiverSequence - right.receiverSequence,
  );
  const blocks: CaptionBlock[] = [];
  for (const fragment of ordered) {
    const previous = blocks.at(-1);
    const joinsPrevious = previous
      && previous.speaker === fragment.speaker
      && fragment.startMs - previous.endMs <= gapThresholdMs;
    if (joinsPrevious) {
      previous.text += fragment.delta;
      previous.endMs = Math.max(previous.endMs, fragment.endMs);
      previous.fragments.push(fragment);
      continue;
    }
    blocks.push({
      id: fragment.eventId,
      speaker: fragment.speaker,
      text: fragment.delta,
      startMs: fragment.startMs,
      endMs: fragment.endMs,
      fragments: [fragment],
    });
  }
  return blocks;
}
