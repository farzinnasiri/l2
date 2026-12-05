import { defineTable } from "convex/server";
import { v } from "convex/values";
import { legacyClientClockArgs } from "../learning_profile/clock";

export const familiarityValidator = v.union(
  v.literal("stranger"), v.literal("recognized"), v.literal("regular"), v.literal("friend"),
);
export const memoryFactValidator = v.object({
  text: v.string(),
  evidence: v.string(),
  salience: v.number(),
  at: v.number(),
});
export const lineValidator = v.object({
  speakerId: v.string(),
  text: v.string(),
  translation: v.string(),
});
export const storedLineValidator = v.union(
  lineValidator,
  v.object({
    speaker: v.string(),
    text: v.string(),
    translation: v.string(),
  }),
);
export const noteValidator = v.object({
  learnerSaid: v.string(),
  better: v.string(),
  why: v.string(),
});
export const receiptValidator = v.object({
  turnId: v.string(),
  utterance: v.string(),
  resultJson: v.string(),
  latencyMs: v.number(),
  usageJson: v.optional(v.string()),
});

export const lifeTables = {
  lifeSaves: defineTable({
    learningProfileId: v.id("learningProfiles"),
    packId: v.string(),
    stateJson: v.string(),
    version: v.number(),
    updatedAt: v.number(),
    pendingTurn: v.optional(v.object({ id: v.string(), at: v.number() })),
  }).index("by_profile_pack", ["learningProfileId", "packId"]),

  lifeCharacterMemories: defineTable({
    learningProfileId: v.id("learningProfiles"),
    packId: v.string(),
    characterId: v.string(),
    familiarity: familiarityValidator,
    meetings: v.number(),
    warmth: v.number(),
    facts: v.array(memoryFactValidator),
    openThreads: v.array(memoryFactValidator),
    episodeLog: v.array(v.object({ runId: v.string(), text: v.string(), at: v.number() })),
    updatedAt: v.number(),
  }).index("by_profile_pack_character", ["learningProfileId", "packId", "characterId"]),

  lifeMissionRuns: defineTable({
    learningProfileId: v.id("learningProfiles"),
    packId: v.string(),
    runKey: v.string(),
    mode: v.optional(v.union(v.literal("mission"), v.literal("free_talk"))),
    day: v.number(),
    missionId: v.optional(v.string()),
    characterId: v.string(),
    status: v.union(v.literal("active"), v.literal("completed"), v.literal("closed"), v.literal("failed")),
    parameters: v.record(v.string(), v.string()),
    transcript: v.array(storedLineValidator),
    outcome: v.union(v.string(), v.null()),
    review: v.array(noteValidator),
    receipts: v.array(receiptValidator),
    memoryStatus: v.union(v.literal("pending"), v.literal("writing"), v.literal("done"), v.literal("error")),
    accessPlanKey: v.optional(v.string()),
    // Legacy italian-neighborhood run fields preserved for existing dev rows.
    complication: v.optional(v.string()),
    phrases: v.optional(v.array(v.string())),
    spentCents: v.optional(v.number()),
    memoryLatencyMs: v.optional(v.number()),
    memoryUsageJson: v.optional(v.string()),
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
  }).index("by_profile_pack_run", ["learningProfileId", "packId", "runKey"]),

  lifeDailyEngagement: defineTable({
    learningProfileId: v.id("learningProfiles"),
    packId: v.string(),
    localDate: v.string(),
    activeSeconds: v.number(),
    missionsCompleted: v.number(),
    freeTalkTurns: v.number(),
    batteryCreditsAwarded: v.number(),
    updatedAt: v.number(),
  })
    .index("by_profile_pack_date", ["learningProfileId", "packId", "localDate"])
    .index("by_profile_date", ["learningProfileId", "localDate"]),
};

export const talkArgs = {
  learningProfileId: v.id("learningProfiles"), packId: v.string(), version: v.number(),
  turnId: v.string(), dialogueId: v.string(), utterance: v.string(), greeting: v.boolean(),
  ...legacyClientClockArgs,
};
export const talkResultValidator = v.object({
  stateJson: v.string(), version: v.number(), resultJson: v.string(), latencyMs: v.number(),
});
