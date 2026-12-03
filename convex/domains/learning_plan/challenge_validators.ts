import { v } from "convex/values";
import { isRoleplayStep, type AuthoredChallengeStep } from "../../../src/domains/challenges/model";

const phrase = v.object({ term: v.string(), translation: v.string() });

const stepBase = {
  stepKey: v.string(),
  order: v.number(),
  title: v.string(),
  summary: v.string(),
  learn: v.optional(v.object({ familyId: v.string(), targetId: v.string() })),
  phrases: v.array(phrase),
};

const roleplayStep = v.object({
  ...stepBase,
  kind: v.optional(v.literal("roleplay")),
  outcomeKey: v.string(),
  criterionKey: v.string(),
  variantKey: v.string(),
  alternateVariantKey: v.string(),
  rubricVersion: v.number(),
  preferredChannel: v.union(v.literal("in_person"), v.literal("text_messages"), v.literal("call")),
  roleplaySeed: v.object({
    situation: v.string(),
    pressure: v.union(v.literal("gentle"), v.literal("realistic")),
    briefGoals: v.array(v.string()),
    requiredFollowUp: v.string(),
    targetChunks: v.array(v.string()),
    acceptableShortReplies: v.array(v.string()),
  }),
  finalTest: v.optional(v.boolean()),
});

const prepStep = v.object({
  ...stepBase,
  kind: v.literal("prep"),
  session: v.optional(v.union(
    v.object({ kind: v.literal("grammar"), topicId: v.string() }),
    v.object({
      kind: v.literal("scene"), topic: v.string(),
      complexity: v.union(v.literal("focused"), v.literal("layered"), v.literal("bustling")),
    }),
    v.object({
      kind: v.literal("speaking"), topic: v.string(), communicationAim: v.string(),
      plannedSeconds: v.union(v.literal(180), v.literal(300)),
    }),
    v.object({
      kind: v.literal("reading"), topic: v.string(),
      format: v.union(v.literal("article"), v.literal("essay"), v.literal("dialogue"), v.literal("letter")),
    }),
  )),
});

const examStep = v.object({
  ...stepBase,
  kind: v.literal("exam"),
  exam: v.object({ checks: v.array(v.string()), opening: v.string() }),
});

const step = v.union(roleplayStep, prepStep, examStep);
const level = v.union(v.literal("A1"), v.literal("A2"), v.literal("B1"), v.literal("B2"));
const category = v.union(
  v.literal("roleplay"), v.literal("grammar"), v.literal("describe"),
  v.literal("speaking"), v.literal("words"), v.literal("reading"),
);

/** A Challenge made with L2 (and, for the chat harness, any Challenge). Same shape as an authored one, without example turns. */
export const customChallengeValidator = v.object({
  challengeKey: v.string(),
  edition: v.number(),
  language: v.string(),
  title: v.string(),
  libraryLabel: v.string(),
  outcome: v.string(),
  summary: v.string(),
  days: v.number(),
  dailyMinutes: v.number(),
  finale: v.optional(v.object({ title: v.string(), detail: v.string() })),
  category: v.optional(category),
  level: v.optional(level),
  steps: v.array(step),
});

/** Example turns and Borgo missions stay with authored packs; clients and custom rows don't carry them. */
export function withoutAuthoringFields(step: AuthoredChallengeStep) {
  if (!isRoleplayStep(step)) return step;
  const copy = { ...step };
  delete copy.entries;
  delete copy.lifeMissionId;
  return copy;
}
