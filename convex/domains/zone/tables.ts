import { defineTable } from "convex/server";
import { v, type Infer } from "convex/values";
import { ZONE_FACES, ZONE_SAYS } from "../../../shared/zone/model";

const faceValidator = v.union(...ZONE_FACES.map((face) => v.literal(face)));
const lineValidator = v.object({ text: v.string(), translation: v.string(), face: faceValidator });

export const zoneOutcomeValidator = v.union(v.literal("right"), v.literal("close"), v.literal("miss"), v.literal("skip"));
export const zoneSayValidator = v.union(...ZONE_SAYS.map((say) => v.literal(say)));

export const zoneReplyValidator = v.object({
  key: v.string(),
  meaning: v.string(),
  text: v.string(),
  word: v.optional(v.object({ text: v.string(), translation: v.string(), termId: v.optional(v.id("terms")) })),
  wrongWords: v.array(v.string()),
  reaction: lineValidator,
});

export const zoneExchangeValidator = v.object({
  key: v.string(),
  kind: v.union(v.literal("written"), v.literal("greeting"), v.literal("closing")),
  topic: v.optional(v.string()),
  line: lineValidator,
  replies: v.array(zoneReplyValidator),
});

export const zoneLevelUpValidator = v.object({ term: v.string(), from: v.number(), to: v.number() });

export const zoneMessageValidator = v.object({
  key: v.string(),
  from: v.union(v.literal("l2"), v.literal("you")),
  text: v.string(),
  translation: v.optional(v.string()),
  face: v.optional(faceValidator),
  outcome: v.optional(zoneOutcomeValidator),
  correction: v.optional(v.string()),
  note: v.optional(v.string()),
  levelUp: v.optional(zoneLevelUpValidator),
  word: v.optional(v.object({ text: v.string(), translation: v.string(), saved: v.boolean(), level: v.optional(v.number()) })),
});

export const zoneFlowValidator = v.object({
  turn: v.number(),
  energy: v.number(),
  say: zoneSayValidator,
  rightInRow: v.number(),
  answered: v.number(),
  restAt: v.number(),
  written: v.number(),
  writing: v.boolean(),
  typing: v.boolean(),
  turnStartedAt: v.number(),
});

export const zoneEndReasonValidator = v.union(v.literal("left"), v.literal("rested"), v.literal("idle"));

export const zoneTables = {
  zoneSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    status: v.union(v.literal("prepared"), v.literal("active"), v.literal("ended")),
    flow: zoneFlowValidator,
    ahead: v.array(zoneExchangeValidator),
    messages: v.array(zoneMessageValidator),
    waiting: v.optional(v.object({ turn: v.number(), key: v.string(), reply: v.string(), text: v.string(), helped: v.boolean(), at: v.number() })),
    settledTerms: v.array(v.string()),
    missedWords: v.array(v.string()),
    topics: v.array(v.string()),
    battery: v.optional(v.object({ localDate: v.string(), timeZone: v.string(), dailyCredits: v.array(v.number()), lifeMinutes: v.number() })),
    writing: v.optional(v.object({ id: v.string(), at: v.number(), first: v.boolean() })),
    counted: v.optional(v.boolean()),
    endReason: v.optional(zoneEndReasonValidator),
    createdAt: v.number(),
    openedAt: v.optional(v.number()),
    updatedAt: v.number(),
    endedAt: v.optional(v.number()),
  })
    .index("by_learningProfileId_and_status_and_createdAt", ["learningProfileId", "status", "createdAt"])
    .index("by_learningProfileId_and_createdAt", ["learningProfileId", "createdAt"]),

  zoneMemories: defineTable({
    learningProfileId: v.id("learningProfiles"),
    sessions: v.number(),
    facts: v.array(v.string()),
    topics: v.array(v.string()),
    missedWords: v.array(v.string()),
    energy: v.optional(v.number()),
    playedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),
};

export type ZoneExchange = Infer<typeof zoneExchangeValidator>;
export type ZoneReply = Infer<typeof zoneReplyValidator>;
export type ZoneFlow = Infer<typeof zoneFlowValidator>;
export type ZoneStoredMessage = Infer<typeof zoneMessageValidator>;
