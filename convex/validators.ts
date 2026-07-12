import { v } from "convex/values";

export const languageValidator = v.union(
  v.literal("it"),
  v.literal("de"),
  v.literal("es"),
);

export const srsLevelValidator = v.union(
  v.literal(0),
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
);

export const proficiencyValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
  v.literal(6),
);

export const personaValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
);

export const missionValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5),
);

export const termMeaningValidator = v.object({
  translation: v.string(),
  grammaticalContext: v.optional(v.string()),
  contextPhrase: v.optional(v.string()),
  contextTranslation: v.optional(v.string()),
});

export const contentSentenceValidator = v.object({
  text: v.string(),
  translation: v.string(),
  index: v.number(),
});

export const contentParagraphValidator = v.object({
  text: v.string(),
  translation: v.string(),
  sentences: v.array(contentSentenceValidator),
  index: v.number(),
});

export const contentSourceValidator = v.object({
  title: v.string(),
  url: v.string(),
  publisher: v.optional(v.string()),
});

export const contentMetaValidator = v.object({
  pipelineVersion: v.union(v.literal("story_v1"), v.literal("daily_digest_v2")),
  writerAgent: v.union(v.literal("storyteller"), v.literal("source_editor")),
  storyLength: v.union(v.literal("short"), v.literal("medium"), v.literal("long")),
  ideaDomainId: v.string(),
  isExploration: v.boolean(),
  vocabularySeeds: v.array(v.string()),
  entropyNonce: v.string(),
});

export const contentStatusValidator = v.union(
  v.literal("unread"),
  v.literal("in_progress"),
  v.literal("complete"),
);

export const chatRoleValidator = v.union(v.literal("user"), v.literal("assistant"));

export const coachSessionModeValidator = v.union(
  v.literal("general"),
  v.literal("reading_lab"),
  v.literal("roleplay"),
);

export const roleplayReviewStatusValidator = v.union(
  v.literal("pending"),
  v.literal("generating"),
  v.literal("ready"),
  v.literal("failed"),
);

export const roleplayPressureValidator = v.union(
  v.literal("gentle"),
  v.literal("realistic"),
  v.literal("chaotic"),
);

export const roleplayDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const roleplayCastModeValidator = v.union(
  v.literal("one"),
  v.literal("multi"),
  v.literal("moving"),
);

export const roleplayStatusValidator = v.union(
  v.literal("draft"),
  v.literal("ready"),
  v.literal("active"),
  v.literal("completed"),
  v.literal("failed"),
);

export const roleplayMessageRoleValidator = v.union(
  v.literal("user"),
  v.literal("npc"),
  v.literal("scene"),
);

export const roleplayCoachMessageRoleValidator = v.union(
  v.literal("user"),
  v.literal("coach"),
);

export const roleplayCoachToolTypeValidator = v.union(
  v.literal("meaning"),
  v.literal("build_reply"),
  v.literal("situation"),
  v.literal("draft"),
  v.literal("review_summary"),
  v.literal("retry_plan"),
  // Legacy values remain valid for persisted coach messages.
  v.literal("next_move"),
  v.literal("check_draft"),
  v.literal("repair"),
  v.literal("tone"),
);

export const roleplayCharacterValidator = v.object({
  id: v.string(),
  name: v.string(),
  role: v.string(),
  personality: v.string(),
  privateContext: v.optional(v.string()),
  motivation: v.optional(v.string()),
  relationshipToParticipant: v.optional(v.string()),
  conversationalHabits: v.optional(v.string()),
  bigFive: v.optional(v.object({
    openness: v.number(),
    conscientiousness: v.number(),
    extraversion: v.number(),
    agreeableness: v.number(),
    neuroticism: v.number(),
  })),
  speakingStyle: v.string(),
});

export const roleplaySceneValidator = v.object({
  index: v.number(),
  title: v.string(),
  objective: v.string(),
  setup: v.string(),
  setupTranslation: v.optional(v.string()),
  successCriteria: v.array(v.string()),
});

export const roleplayScenarioValidator = v.object({
  title: v.string(),
  setting: v.string(),
  participantRole: v.optional(v.string()),
  learnerRole: v.optional(v.string()),
  worldContext: v.optional(v.string()),
  participantContext: v.optional(v.string()),
  relationshipContext: v.optional(v.string()),
  stakes: v.optional(v.string()),
  objective: v.string(),
  pressure: roleplayPressureValidator,
  castMode: roleplayCastModeValidator,
  characters: v.array(roleplayCharacterValidator),
  scenes: v.array(roleplaySceneValidator),
  keyPhrases: v.array(v.string()),
  opener: v.object({
    speakerName: v.string(),
    content: v.string(),
    translation: v.optional(v.string()),
  }),
  maxTurns: v.number(),
  turnTimeLimitSeconds: v.number(),
});

export const roleplayRequestValidator = v.object({
  situation: v.string(),
  pressure: roleplayPressureValidator,
  difficulty: v.optional(roleplayDifficultyValidator),
  castMode: roleplayCastModeValidator,
  language: v.string(),
});

export const roleplayReviewCriterionValidator = v.object({
  id: v.union(
    v.literal("comprehension"),
    v.literal("response"),
    v.literal("expression"),
  ),
  label: v.string(),
  score: v.number(),
  rationale: v.string(),
  rationaleTranslation: v.optional(v.string()),
  evidence: v.string(),
});

export const roleplayReviewTermCandidateValidator = v.object({
  term: v.string(),
  meaning: v.string(),
  contextPhrase: v.optional(v.string()),
  // Legacy review records may still contain reviewer-generated enrichment.
  contextTranslation: v.optional(v.string()),
  grammaticalContext: v.optional(v.string()),
});

export const roleplayReviewNextActionValidator = v.object({
  title: v.string(),
  detail: v.optional(v.string()),
  count: v.number(),
});

export const roleplayPaceBandValidator = v.union(
  v.literal("fluid"),
  v.literal("on_pace"),
  v.literal("deliberate"),
  v.literal("stalled"),
);

export const roleplayResponseTimingValidator = v.object({
  wallMs: v.number(),
  activeMs: v.number(),
  targetMs: v.number(),
  systemWaitMs: v.number(),
  usedCoach: v.boolean(),
  usedTranslation: v.boolean(),
  algorithmVersion: v.literal("pace_v1"),
});

export const roleplayReviewPaceValidator = v.object({
  eligibleTurns: v.number(),
  onPaceTurns: v.number(),
  medianActiveMs: v.number(),
  medianTargetMs: v.number(),
  medianRatio: v.number(),
  turns: v.array(v.object({
    turnIndex: v.number(),
    activeMs: v.number(),
    targetMs: v.number(),
    ratio: v.number(),
    band: roleplayPaceBandValidator,
    assisted: v.boolean(),
  })),
});

export const roleplayReviewValidator = v.object({
  summary: v.string(),
  survived: v.boolean(),
  score: v.number(),
  criteria: v.array(roleplayReviewCriterionValidator),
  strengths: v.array(v.string()),
  weakPoints: v.array(v.string()),
  suggestedDrills: v.array(v.string()),
  understood: v.optional(v.array(v.string())),
  missed: v.optional(v.array(v.string())),
  bestProducedPhrase: v.optional(v.string()),
  repairMoment: v.optional(v.string()),
  priority: v.optional(v.string()),
  retryDrill: v.optional(v.string()),
  coachUsage: v.optional(v.string()),
  pace: v.optional(roleplayReviewPaceValidator),
  termCandidates: v.optional(v.array(roleplayReviewTermCandidateValidator)),
  nextActions: v.optional(v.array(roleplayReviewNextActionValidator)),
});

export const readingLabFormatValidator = v.union(
  v.literal("essay"),
  v.literal("article"),
  v.literal("dialogue"),
  v.literal("letter"),
);

export const readingLabLengthValidator = v.union(
  v.literal("short"),
  v.literal("medium"),
  v.literal("long"),
);

export const readingLabDifficultyValidator = v.union(
  v.literal("simple"),
  v.literal("adaptive"),
  v.literal("challenge"),
);

export const readingLabTopicSourceValidator = v.union(
  v.literal("interest"),
  v.literal("adjacent"),
  v.literal("custom"),
  v.literal("surprise"),
);

export const readingLabStatusValidator = v.union(
  v.literal("queued"),
  v.literal("planning"),
  v.literal("drafting"),
  v.literal("reviewing"),
  v.literal("structuring"),
  v.literal("ready"),
  v.literal("failed"),
);

export const readingLabRequestValidator = v.object({
  format: readingLabFormatValidator,
  topic: v.string(),
  topicSource: readingLabTopicSourceValidator,
  domainId: v.optional(v.string()),
  length: readingLabLengthValidator,
  difficulty: readingLabDifficultyValidator,
  language: v.string(),
  vocabularySeeds: v.optional(v.array(v.string())),
});

export const readingLabScenarioValidator = v.object({
  topic: v.string(),
  domainId: v.string(),
  isExploration: v.boolean(),
  angle: v.string(),
  take: v.string(),
  tone: v.string(),
  targetWordCount: v.number(),
  targetLevel: v.number(),
  entropyNonce: v.string(),
});
export const contentOriginValidator = v.union(
  v.literal("daily"),
  v.literal("imported"),
);

export const readingImportKindValidator = v.union(
  v.literal("text"),
  v.literal("images"),
  v.literal("pdf"),
);
