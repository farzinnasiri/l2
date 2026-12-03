import { v } from "convex/values";
import type { AuthoredChallengeStep } from "../../../src/domains/challenges/model";

const phrase = v.object({ term: v.string(), translation: v.string() });

const step = v.object({
  stepKey: v.string(),
  order: v.number(),
  title: v.string(),
  summary: v.string(),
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
  learn: v.optional(v.object({ familyId: v.string(), targetId: v.string() })),
  phrases: v.array(phrase),
  finalTest: v.optional(v.boolean()),
});

/** A Challenge made with L2. Same shape as an authored one, without example turns. */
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
  steps: v.array(step),
});

/** Example turns and Borgo missions stay with authored packs; clients and custom rows don't carry them. */
export function withoutAuthoringFields(step: AuthoredChallengeStep) {
  const copy = { ...step };
  delete copy.entries;
  delete copy.lifeMissionId;
  return copy;
}
