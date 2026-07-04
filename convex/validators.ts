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

export const stealablePhraseValidator = v.object({
  phrase: v.string(),
  explanation: v.string(),
});

export const contentSourceValidator = v.object({
  title: v.string(),
  url: v.string(),
  publisher: v.optional(v.string()),
});

export const contentMetaValidator = v.object({
  pipelineVersion: v.literal("story_v1"),
  writerAgent: v.literal("storyteller"),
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
