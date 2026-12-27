import { learningContentLevel } from "../../../shared/learning-profile/proficiency";
import { COMMUNICATION_FAMILIES } from "../../../shared/guided-learning/communication_catalog";
import { LANGUAGE_ESSENTIAL_INDEX } from "../../../shared/guided-learning/essentials_index";
import type { LearningTarget } from "../../../shared/guided-learning/learning_target";
import {
  guidedLearningTopicRequiresAudio,
  type GuidedLearningSelectionInput,
} from "../../../shared/guided-learning/topic";
import type { LanguageCode } from "../../../shared/learning-profile/languages";

export type GuidedLearningProgressSnapshot = {
  topicId: string;
  lessonCompletedAt?: number;
  passedPracticeSlotIds: string[];
  attemptCounts?: Array<{ sessionKey: string; count: number }>;
  latestLessonPassed?: boolean;
  lastLessonReviewedAt?: number;
  latestPracticePassed?: boolean;
  latestPracticeSlotId?: string | null;
  lastPracticedAt?: number;
  lastPassedAt?: number;
  updatedAt: number;
};

export type GuidedLearningRecommendation = {
  track: "essentials" | "communication";
  target: LearningTarget;
  selection: GuidedLearningSelectionInput;
  retry: boolean;
  continuity: boolean;
  lastEngagedAt: number;
};

const EARLY_ITALIAN_COMMUNICATION_TARGETS: readonly string[] = [
  "conversation.start",
  "conversation.small-talk",
  "negotiation.request",
  "repair.repeat",
  "repair.slow",
];

function communicationPriority(familyId?: string, targetId?: string) {
  const order = EARLY_ITALIAN_COMMUNICATION_TARGETS.indexOf(`${familyId}.${targetId}`);
  return order < 0 ? EARLY_ITALIAN_COMMUNICATION_TARGETS.length : order;
}

function attemptCount(
  progress: GuidedLearningProgressSnapshot | undefined,
  sessionKey: string,
) {
  return progress?.attemptCounts?.find((item) => item.sessionKey === sessionKey)?.count ?? 0;
}

function essentialsRecommendation(input: {
  languageCode: LanguageCode;
  levelId: number;
  progress: GuidedLearningProgressSnapshot[];
}): GuidedLearningRecommendation | null {
  const progressByTopic = new Map(input.progress.map((item) => [item.topicId, item]));
  const chapters = LANGUAGE_ESSENTIAL_INDEX.filter(
    (topic) =>
      topic.languageCode === input.languageCode
      && topic.levelId === learningContentLevel(input.levelId)
      && !guidedLearningTopicRequiresAudio(topic.id),
  );
  const incomplete = chapters.filter((topic) => {
    const progress = progressByTopic.get(topic.id);
    return !progress?.lessonCompletedAt
      || progress.passedPracticeSlotIds.length < topic.practiceCount;
  });
  if (!incomplete.length) return null;
  const lastEssentialsEngagedAt = Math.max(
    0,
    ...chapters.map((topic) => progressByTopic.get(topic.id)?.updatedAt ?? 0),
  );

  const active = incomplete
    .filter((topic) => {
      const progress = progressByTopic.get(topic.id);
      return Boolean(progress?.lessonCompletedAt || progress?.attemptCounts?.length);
    })
    .sort((left, right) =>
      (progressByTopic.get(right.id)?.updatedAt ?? 0)
      - (progressByTopic.get(left.id)?.updatedAt ?? 0)
    )[0];
  const topic = active ?? incomplete[0];
  const progress = progressByTopic.get(topic.id);
  const target: LearningTarget = {
    id: topic.id,
    categoryId: "language_essentials",
    label: topic.title,
    outcome: topic.outcome,
    strategy: "systems",
  };

  if (!progress?.lessonCompletedAt) {
    return {
      track: "essentials",
      target,
      selection: { mode: "lesson", topicId: topic.id, practiceSlotId: null },
      retry: attemptCount(progress, "lesson") > 0 && progress?.latestLessonPassed === false,
      continuity: Boolean(progress?.attemptCounts?.length),
      lastEngagedAt: progress?.lastLessonReviewedAt ?? progress?.updatedAt ?? lastEssentialsEngagedAt,
    };
  }

  const practiceSlotId = Array.from(
    { length: topic.practiceCount },
    (_, index) => `${topic.id}.practice-${index + 1}`,
  ).find((id) => !progress.passedPracticeSlotIds.includes(id));
  if (!practiceSlotId) return null;
  return {
    track: "essentials",
    target,
    selection: { mode: "practice", topicId: topic.id, practiceSlotId },
    retry:
      progress.latestPracticeSlotId === practiceSlotId
      && progress.latestPracticePassed === false,
    continuity: true,
    lastEngagedAt: progress.lastPracticedAt ?? progress.updatedAt,
  };
}

function communicationRecommendation(input: {
  languageCode: LanguageCode;
  levelId: number;
  progress: GuidedLearningProgressSnapshot[];
  prioritizeEarlyExchanges: boolean;
}): GuidedLearningRecommendation | null {
  const contentLevel = learningContentLevel(input.levelId);
  const entries = COMMUNICATION_FAMILIES.flatMap((family) =>
    family.targets.map((target) => {
      const topicId = `${input.languageCode}.communication.${family.id}.${target.id}.l${contentLevel}`;
      const progress = input.progress.find((item) => item.topicId === topicId);
      return { family, target, topicId, progress };
    })
  );
  const failed = entries
    .filter((entry) => entry.progress?.latestPracticePassed === false)
    .sort((left, right) =>
      (right.progress?.lastPracticedAt ?? 0)
      - (left.progress?.lastPracticedAt ?? 0)
    )[0];
  const selected = failed ?? entries.sort((left, right) => {
    const coverageOrder = (left.progress?.lastPassedAt ?? 0) - (right.progress?.lastPassedAt ?? 0);
    if (coverageOrder || !input.prioritizeEarlyExchanges) return coverageOrder;
    return communicationPriority(left.family.id, left.target.id)
      - communicationPriority(right.family.id, right.target.id);
  })[0];
  if (!selected) return null;
  return {
    track: "communication",
    target: {
      id: selected.topicId,
      categoryId: selected.family.id,
      label: selected.target.label,
      outcome: selected.target.outcome,
      strategy: "communication",
    },
    selection: {
      mode: "practice",
      topicId: selected.topicId,
      practiceSlotId: null,
      familyId: selected.family.id,
      targetId: selected.target.id,
    },
    retry: selected.progress?.latestPracticePassed === false,
    continuity: false,
    lastEngagedAt: selected.progress?.lastPracticedAt ?? 0,
  };
}

export function nextGuidedLearningRecommendation(input: {
  languageCode: LanguageCode;
  levelId: number;
  progress: GuidedLearningProgressSnapshot[];
  wantsGrammar?: boolean;
}): GuidedLearningRecommendation | null {
  const prioritizeEarlyExchanges = input.languageCode === "it"
    && (input.levelId === 0 || input.levelId === 1);
  const communication = communicationRecommendation({ ...input, prioritizeEarlyExchanges });
  const preferCommunicationOnTie = prioritizeEarlyExchanges && communication !== null
    && communicationPriority(communication.selection.familyId, communication.selection.targetId)
      < EARLY_ITALIAN_COMMUNICATION_TARGETS.length;
  const essentials = essentialsRecommendation(input);
  const recommendations = [
    input.wantsGrammar === false && communication && !essentials?.retry ? null : essentials,
    communication,
  ].filter((item): item is GuidedLearningRecommendation => Boolean(item));
  return recommendations.sort((left, right) => {
    if (left.retry !== right.retry) return left.retry ? -1 : 1;
    if (left.continuity !== right.continuity) return left.continuity ? -1 : 1;
    if (left.lastEngagedAt !== right.lastEngagedAt) {
      return left.lastEngagedAt - right.lastEngagedAt;
    }
    const preferredTrack = preferCommunicationOnTie ? "communication" : "essentials";
    return left.track === preferredTrack ? -1 : 1;
  })[0] ?? null;
}
