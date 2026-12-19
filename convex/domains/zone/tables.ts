import { defineTable } from "convex/server";
import { v, type Infer } from "convex/values";
import { ZONE_FACES } from "../../../shared/zone/model";
import { ZONE_INTENTS } from "./catalog/types";

const faceValidator = v.union(...ZONE_FACES.map((face) => v.literal(face)));
const lineValidator = v.object({ text: v.string(), translation: v.string(), face: faceValidator });

export const ZONE_BEATS = ["chat", "introduce", "use", "recall", "photo"] as const;
export const ZONE_VOICES = ["plain", "warm", "playful", "dry", "bold"] as const;
export const ZONE_EVENTS = ["met", "noticed", "chose", "recalled", "produced", "missed"] as const;

export const zoneOutcomeValidator = v.union(v.literal("right"), v.literal("close"), v.literal("miss"), v.literal("skip"));
export const zoneIntentValidator = v.union(...ZONE_INTENTS.map((intent) => v.literal(intent)));
const beatValidator = v.union(...ZONE_BEATS.map((beat) => v.literal(beat)));
const voiceValidator = v.union(...ZONE_VOICES.map((voice) => v.literal(voice)));
const topicMoveValidator = v.union(v.literal("first"), v.literal("open"), v.literal("continue"));

export const zoneReplyValidator = v.object({
  key: v.string(),
  meaning: v.string(),
  text: v.string(),
  word: v.optional(v.object({ text: v.string(), translation: v.string(), termId: v.optional(v.id("terms")) })),
  wrongWords: v.array(v.string()),
  reaction: lineValidator,
  intent: v.optional(zoneIntentValidator),
  item: v.optional(v.string()),
  voice: v.optional(voiceValidator),
});

export const zoneExchangeValidator = v.object({
  key: v.string(),
  kind: v.union(v.literal("written"), v.literal("greeting"), v.literal("closing")),
  beat: beatValidator,
  topicMove: topicMoveValidator,
  item: v.optional(v.string()),
  photoId: v.optional(v.id("_storage")),
  callback: v.optional(v.string()),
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
  photoId: v.optional(v.id("_storage")),
  outcome: v.optional(zoneOutcomeValidator),
  correction: v.optional(v.string()),
  note: v.optional(v.string()),
  levelUp: v.optional(zoneLevelUpValidator),
  item: v.optional(v.string()),
  word: v.optional(v.object({ text: v.string(), translation: v.string(), saved: v.boolean(), level: v.optional(v.number()) })),
});

export const zoneFlowValidator = v.object({
  turn: v.number(),
  effort: v.union(v.literal("tap"), v.literal("keys")),
  calm: v.boolean(),
  stretch: v.number(),
  answered: v.number(),
  restAt: v.number(),
  written: v.number(),
  judge: v.boolean(),
  topic: v.number(),
  onTopic: v.number(),
  lastTeach: v.number(),
  pending: v.optional(zoneIntentValidator),
  offered: v.array(zoneIntentValidator),
  turnStartedAt: v.number(),
});

export const zoneSlotValidator = v.object({
  key: v.string(),
  fresh: v.boolean(),
  steps: v.array(beatValidator),
  done: v.number(),
  at: v.number(),
});

export const zoneAgendaValidator = v.object({
  slots: v.array(zoneSlotValidator),
  photo: v.optional(v.object({ premise: v.string(), storageId: v.id("_storage"), shown: v.boolean() })),
  callback: v.optional(v.string()),
});

export const zoneEndReasonValidator = v.union(v.literal("left"), v.literal("rested"), v.literal("idle"));

export const zoneTables = {
  zoneSessions: defineTable({
    learningProfileId: v.id("learningProfiles"),
    status: v.union(v.literal("prepared"), v.literal("active"), v.literal("ended")),
    flow: zoneFlowValidator,
    agenda: zoneAgendaValidator,
    ahead: v.array(zoneExchangeValidator),
    messages: v.array(zoneMessageValidator),
    waiting: v.optional(v.object({ turn: v.number(), key: v.string(), reply: v.string(), text: v.string(), helped: v.boolean(), at: v.number() })),
    settledTerms: v.array(v.string()),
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
    stretch: v.optional(v.number()),
    style: v.array(v.object({ voice: voiceValidator, count: v.number() })),
    callbacks: v.array(v.object({ gist: v.string(), at: v.number(), usedAt: v.optional(v.number()) })),
    seenPhotos: v.array(v.string()),
    playedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_learningProfileId", ["learningProfileId"]),

  /** What happened to one piece of language in Zone. Append-only: stages are worked out from these on read. */
  zoneTraces: defineTable({
    learningProfileId: v.id("learningProfiles"),
    key: v.string(),
    event: v.union(...ZONE_EVENTS.map((event) => v.literal(event))),
    sessionId: v.id("zoneSessions"),
    at: v.number(),
  })
    .index("by_learningProfileId_and_at", ["learningProfileId", "at"])
    .index("by_learningProfileId_and_key_and_at", ["learningProfileId", "key", "at"]),

  /** Photos L2 can show, drawn once per premise and shared by every learner. */
  zonePhotos: defineTable({
    premise: v.string(),
    status: v.union(v.literal("drawing"), v.literal("ready"), v.literal("failed")),
    storageId: v.optional(v.id("_storage")),
    createdAt: v.number(),
  }).index("by_premise", ["premise"]),
};

export type ZoneExchange = Infer<typeof zoneExchangeValidator>;
export type ZoneReply = Infer<typeof zoneReplyValidator>;
export type ZoneFlow = Infer<typeof zoneFlowValidator>;
export type ZoneAgenda = Infer<typeof zoneAgendaValidator>;
export type ZoneStoredMessage = Infer<typeof zoneMessageValidator>;
export type ZoneBeat = (typeof ZONE_BEATS)[number];
export type ZoneVoice = (typeof ZONE_VOICES)[number];
export type ZoneEvent = (typeof ZONE_EVENTS)[number];
