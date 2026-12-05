import { ConvexError, v, type Infer } from "convex/values";
import { api, internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { boundedText } from "../../platform/ai/access";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { recordLearnerOutcome } from "../learner_state/outcomes";
import { recordActivityEvidence } from "../learning_plan/activity_evidence";
import { FEATURES } from "../../../shared/features";
import { createLifeGame, learnerDaySeed, lifeGameReducer, missionPermissionsFor } from "../../../shared/life-episode/game_engine";
import type { LifeDialogueSession, LifeGameState, LifeTurnResult } from "../../../shared/life-episode/game_model";
import {
  checkpointEvents, creditedCheckpointSeconds, findSave, lifeLanguageBattery, readSave,
  recordEngagement, replayCheckpoint, requireLifePack, requireVersion, todayEngagement,
} from "./commands";
import { endRun, findMemory, recordMeeting } from "./memory";
import { familiarityValidator, lineValidator, noteValidator, talkArgs, talkResultValidator } from "./tables";
import { advanceLearnerDay, learnerDay, legacyClientClockArgs } from "../learning_profile/clock";

const saveArgs = { learningProfileId: v.id("learningProfiles"), packId: v.string() };
const dateArgs = legacyClientClockArgs;
const saveFields = { stateJson: v.string(), version: v.number() };
const engagementValidator = v.object({
  activeSeconds: v.number(), missionsCompleted: v.number(), freeTalkTurns: v.number(), batteryGainEstimate: v.number(),
});
const resultFields = { resultJson: v.string(), latencyMs: v.number() };
const turnResultValidator = v.object({
  npcLines: v.array(lineValidator), learnerMove: v.string(), facts: v.array(v.string()),
  proposedOutcome: v.union(v.string(), v.null()),
  npcMood: v.union(v.literal("neutral"), v.literal("warm"), v.literal("impatient"), v.literal("confused")),
  languageNote: v.union(noteValidator, v.null()),
  situation: v.optional(v.union(v.string(), v.null())),
});

const MAX_RUN_TURNS = 48;
const TURN_LEASE_MS = 35_000;

function saveView(save: Doc<"lifeSaves">) {
  return { stateJson: save.stateJson, version: save.version };
}

async function ownedPack(ctx: QueryCtx | MutationCtx, args: {
  learningProfileId: Id<"learningProfiles">;
  packId: string;
}) {
  if (!FEATURES.LIFE_EPISODE_ENABLED) throw new ConvexError("Life is unavailable");
  const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
  return { profile: learningProfile, pack: requireLifePack(args.packId, learningProfile.language) };
}

async function findRun(ctx: MutationCtx, save: Doc<"lifeSaves">, dialogueId: string) {
  return await ctx.db.query("lifeMissionRuns").withIndex("by_profile_pack_run", q => q
    .eq("learningProfileId", save.learningProfileId).eq("packId", save.packId).eq("runKey", dialogueId)).unique();
}

async function openRun(ctx: MutationCtx, save: Doc<"lifeSaves">, state: LifeGameState, now: number) {
  const dialogue = state.dialogue;
  if (!dialogue) return;
  await ctx.db.insert("lifeMissionRuns", {
    learningProfileId: save.learningProfileId, packId: save.packId, runKey: dialogue.id, day: state.day,
    characterId: dialogue.characterId, mode: dialogue.mode, status: "active",
    ...(dialogue.mode === "mission"
      ? { missionId: dialogue.run.missionId, parameters: dialogue.run.parameters }
      : { parameters: {} }),
    transcript: dialogue.lines, outcome: null, review: [], receipts: [], memoryStatus: "pending", startedAt: now,
  });
}

function accessKey(save: Doc<"lifeSaves">, dialogueId: string, turnId: string) {
  return JSON.stringify(["life", save.learningProfileId, save.packId, dialogueId, turnId]);
}

async function unlockExpiredTurn(ctx: MutationCtx, save: Doc<"lifeSaves">, state: LifeGameState, now: number) {
  const { pendingTurn } = save;
  if (!pendingTurn) return;
  if (now - pendingTurn.at < TURN_LEASE_MS) throw new ConvexError({ code: "LIFE_TURN_PENDING" });
  if (state.dialogue) {
    const key = accessKey(save, state.dialogue.id, pendingTurn.id);
    const claim = await ctx.db.query("coachAccessClaims").withIndex("by_accessKey", q =>
      q.eq("accessKey", key)).unique();
    if (claim) await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: claim._id });
  }
  await ctx.db.patch(save._id, { pendingTurn: undefined });
}

const loadStateReturnValidator = v.object({
  save: v.union(v.object(saveFields), v.null()),
  memories: v.record(v.string(), v.object({
    familiarity: familiarityValidator, meetings: v.number(), warmth: v.number(), factsCount: v.number(),
  })),
  todayEngagement: engagementValidator,
  canTalk: v.boolean(),
  languageBattery: v.number(),
});

export const loadState = query({
  args: { ...saveArgs, ...dateArgs },
  returns: loadStateReturnValidator,
  handler: async (ctx, args): Promise<Infer<typeof loadStateReturnValidator>> => {
    const { profile, pack } = await ownedPack(ctx, args);
    const now = Date.now();
    const { localDate, timeZone } = learnerDay(profile);
    const date = { localDate, timeZone };
    const [save, memories, today, availability, languageBattery] = await Promise.all([
      findSave(ctx, args.learningProfileId, pack.id),
      ctx.db.query("lifeCharacterMemories").withIndex("by_profile_pack_character", q => q
        .eq("learningProfileId", args.learningProfileId).eq("packId", pack.id)).take(pack.characters.length),
      todayEngagement(ctx, args.learningProfileId, pack.id, date.localDate),
      ctx.runQuery(api.domains.coach_access.availability_interface.getStatus, {
        learningProfileId: args.learningProfileId,
      }) as Promise<{ capabilities: { life_episode_turn: { allowed: boolean } } }>,
      lifeLanguageBattery(ctx, args.learningProfileId, date, now),
    ]);
    return {
      save: save ? saveView(save) : null,
      memories: Object.fromEntries(memories.map(({ characterId, familiarity, meetings, warmth, facts }) =>
        [characterId, { familiarity, meetings, warmth, factsCount: facts.length }])),
      todayEngagement: today,
      canTalk: availability.capabilities.life_episode_turn.allowed,
      languageBattery,
    };
  },
});

export const initGame = mutation({
  args: { ...saveArgs, ...dateArgs, name: v.string(), avatar: v.union(v.literal("male"), v.literal("female")) },
  returns: v.object(saveFields),
  handler: async (ctx, args) => {
    const { profile, pack } = await ownedPack(ctx, args);
    const existing = await findSave(ctx, profile._id, pack.id);
    if (existing) return saveView(existing);
    const now = Date.now();
    const name = boundedText(args.name, "Name", 32);
    const initial = createLifeGame(pack, learnerDaySeed(profile._id, pack.id, 1), profile.proficiency);
    const avatar = lifeGameReducer(pack, initial, { type: "set_avatar", avatar: args.avatar });
    const started = lifeGameReducer(pack, avatar, { type: "start", name });
    const result = { stateJson: JSON.stringify(started), version: 1 };
    await ctx.db.insert("lifeSaves", { learningProfileId: profile._id, packId: pack.id, ...result, updatedAt: now });
    return result;
  },
});

export const syncCheckpoint = mutation({
  args: { ...saveArgs, ...dateArgs, version: v.number(), eventsJson: v.string() },
  returns: v.object({ ...saveFields, todayEngagement: engagementValidator }),
  handler: async (ctx, args) => {
    const { profile, pack } = await ownedPack(ctx, args);
    const save = await findSave(ctx, profile._id, pack.id);
    if (!save) throw new ConvexError("Start Life first");
    requireVersion(save, args.version);
    const now = Date.now();
    const before = readSave(save);
    await unlockExpiredTurn(ctx, save, before, now);
    const events = checkpointEvents(args.eventsJson);
    const after = replayCheckpoint(pack, before, events);

    if (after.dialogue?.id !== before.dialogue?.id) {
      if (before.dialogue) {
        const run = await findRun(ctx, save, before.dialogue.id);
        if (run) await endRun(ctx, run, "closed", now);
      }
      await openRun(ctx, save, after, now);
    }
    const result = after === before ? saveView(save) : { stateJson: JSON.stringify(after), version: save.version + 1 };
    if (after !== before) await ctx.db.patch(save._id, { ...result, updatedAt: now });
    const today = await recordEngagement(ctx, {
      profile, packId: pack.id, date: await advanceLearnerDay(ctx, profile, now), now, missionCompleted: false, freeTalk: false,
      activeSeconds: creditedCheckpointSeconds(save, before, after, now),
    });
    return { ...result, todayEngagement: today };
  },
});

export const savePhrase = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"), text: v.string(), translation: v.string(),
    contextSentence: v.optional(v.string()), sourceLabel: v.optional(v.string()),
  },
  returns: v.object({ termId: v.id("terms"), created: v.boolean() }),
  handler: async (ctx, args) => {
    const { userId, learningProfile: profile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const term = boundedText(args.text, "Phrase", 450).normalize();
    const termLower = term.toLowerCase();
    const matches = ctx.db.query("terms").withIndex("by_learningProfileId_and_termLower", q =>
      q.eq("learningProfileId", profile._id).eq("termLower", termLower));
    for await (const existing of matches) {
      if (!existing.isArchived) return { termId: existing._id, created: false };
    }
    const translation = boundedText(args.translation, "Translation", 500);
    const sentence = args.contextSentence?.trim().slice(0, 600);
    const source = args.sourceLabel?.trim().slice(0, 120);
    const now = Date.now();
    const termId = await ctx.db.insert("terms", {
      learningProfileId: profile._id, language: profile.language, term, termLower,
      meanings: [{ translation, examples: sentence && sentence !== term ? [{ text: sentence, translation: "" }] : [] }],
      ...(source ? { notes: source } : {}),
      status: 0, favorite: false, isArchived: false, reviewCount: 0, lastReviewedAt: null,
      createdAt: now, updatedAt: now,
    });
    await recordActivityEvidence(ctx, {
      userId, learningProfileId: profile._id, sourceKind: "term", sourceId: String(termId), launchKind: "capture",
      family: "capture", credits: 1, occurredAt: now, allowPlanReconciliation: false,
    });
    return { termId, created: true };
  },
});

const prepareTurnReturnValidator = v.union(
  v.object({ kind: v.literal("replay"), ...saveFields, ...resultFields }),
  v.object({
    kind: v.literal("generate"), stateJson: v.string(), leaseAt: v.number(), claimId: v.id("coachAccessClaims"),
    userId: v.id("users"), accessPlanKey: v.string(), memoryJson: v.string(),
  }),
);

export const prepareTurn = internalMutation({
  args: talkArgs,
  returns: prepareTurnReturnValidator,
  handler: async (ctx, args): Promise<Infer<typeof prepareTurnReturnValidator>> => {
    const { profile, pack } = await ownedPack(ctx, args);
    const save = await findSave(ctx, profile._id, pack.id);
    if (!save) throw new ConvexError("Start Life first");
    const run = await findRun(ctx, save, args.dialogueId);
    const receipt = run?.receipts.find(item => item.turnId === args.turnId);
    if (receipt) {
      if (receipt.utterance !== args.utterance) throw new ConvexError("Turn ID already used for another reply");
      return { kind: "replay" as const, ...saveView(save), resultJson: receipt.resultJson, latencyMs: receipt.latencyMs };
    }
    requireVersion(save, args.version);
    const state = readSave(save);
    const dialogue = state.dialogue;
    if (!dialogue || dialogue.id !== args.dialogueId || !run || run.status !== "active" ||
      (args.greeting && dialogue.greeted)) throw new ConvexError("This Life dialogue is no longer ready for that turn");
    if (run.receipts.length >= MAX_RUN_TURNS) throw new ConvexError("Close this conversation before starting another");
    const now = Date.now();
    await unlockExpiredTurn(ctx, save, state, now);
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: profile._id, capability: "life_episode_turn", accessKey: accessKey(save, dialogue.id, args.turnId),
    }) as { acquired: boolean; claimId: Id<"coachAccessClaims">; profile: { accessPlanKey: string } };
    if (!reservation.acquired) throw new ConvexError({ code: "LIFE_TURN_PENDING" });
    await ctx.db.patch(save._id, { pendingTurn: { id: args.turnId, at: now } });
    const memory = await findMemory(ctx, profile._id, pack.id, dialogue.characterId);
    return {
      kind: "generate" as const, stateJson: save.stateJson, leaseAt: now, claimId: reservation.claimId,
      userId: profile.userId, accessPlanKey: reservation.profile.accessPlanKey,
      memoryJson: JSON.stringify(memory ? {
        familiarity: memory.familiarity, meetings: memory.meetings, warmth: memory.warmth,
        facts: memory.facts.map(fact => fact.text), openThreads: memory.openThreads.map(thread => thread.text),
      } : null),
    };
  },
});

const leaseArgs = { ...saveArgs, version: v.number(), turnId: v.string(), leaseAt: v.number(), claimId: v.id("coachAccessClaims") };
function ownsTurnLease(save: Doc<"lifeSaves"> | null, args: {
  version: number; turnId: string; leaseAt: number;
}): save is Doc<"lifeSaves"> {
  return !!save && save.version === args.version && save.pendingTurn?.id === args.turnId && save.pendingTurn.at === args.leaseAt;
}

function sanitizeTurn(pack: ReturnType<typeof requireLifePack>, state: LifeGameState, dialogue: LifeDialogueSession, result: LifeTurnResult): LifeTurnResult {
  const allowed = missionPermissionsFor(pack, state);
  const npcLines = result.npcLines.filter(line => line.speakerId === dialogue.characterId &&
    line.text.trim() && line.translation.trim()).slice(0, 2).map(line => ({
      speakerId: line.speakerId, text: line.text.trim().slice(0, 450), translation: line.translation.trim().slice(0, 500),
    }));
  if (!npcLines.length) throw new ConvexError("The character did not return a reply");
  if (dialogue.mode === "free_talk" && npcLines.map(line => line.text).join(" ").split(/\s+/u).length > 40) {
    throw new ConvexError("The character reply exceeded the conversation limit");
  }
  return {
    npcLines, learnerMove: result.learnerMove.slice(0, 80), npcMood: result.npcMood,
    facts: [...new Set(result.facts.filter(fact => allowed.facts.includes(fact)))],
    proposedOutcome: result.proposedOutcome && allowed.outcomes.includes(result.proposedOutcome) ? result.proposedOutcome : null,
    languageNote: result.languageNote,
    situation: result.situation?.slice(0, 500) ?? null,
  };
}

export const commitTurn = internalMutation({
  args: {
    ...talkArgs, ...leaseArgs, result: turnResultValidator, latencyMs: v.number(),
    accessPlanKey: v.string(),
  },
  returns: talkResultValidator,
  handler: async (ctx, args) => {
    const { profile, pack } = await ownedPack(ctx, args);
    const save = await findSave(ctx, profile._id, pack.id);
    if (!ownsTurnLease(save, args)) throw new ConvexError("Life turn lease expired");
    const before = readSave(save);
    const dialogue = before.dialogue;
    const run = await findRun(ctx, save, args.dialogueId);
    if (!dialogue || dialogue.id !== args.dialogueId || run?.status !== "active") throw new ConvexError("Life dialogue changed");
    const result = sanitizeTurn(pack, before, dialogue, args.result);
    if (args.greeting) {
      result.facts = [];
      result.proposedOutcome = null;
    }
    const after = lifeGameReducer(pack, before, args.greeting
      ? { type: "npc_greeting", dialogueId: dialogue.id, result }
      : { type: "reply", dialogueId: dialogue.id, turn: dialogue.turn, text: args.utterance, result });
    if (after === before) throw new ConvexError("Life dialogue changed");
    const next = after.dialogue;
    const completed = next?.mode === "mission" && next.run.status === "completed";
    const advancedStage = dialogue.mode === "mission" && next?.mode === "mission" && next.stageIndex !== dialogue.stageIndex;
    const learnerLine = { speakerId: "learner", text: args.utterance, translation: "" };
    const appended = next
      ? next.lines.slice(-(1 + result.npcLines.length + Number(completed || advancedStage)))
      : [learnerLine, ...result.npcLines];
    const notes = after.notes !== before.notes ? after.notes.slice(-1) : [];
    result.languageNote = notes[0] ?? null;
    const resultJson = JSON.stringify(result);
    const now = Date.now();
    const runUpdates = {
      transcript: args.greeting ? next?.lines ?? result.npcLines : [...run.transcript, ...appended],
      outcome: completed && next.mode === "mission" ? next.run.outcome : run.outcome,
      review: [...run.review, ...notes],
      receipts: [...run.receipts, { turnId: args.turnId, utterance: args.utterance, resultJson, latencyMs: args.latencyMs }],
      accessPlanKey: args.accessPlanKey,
    };
    const updatedRun = { ...run, ...runUpdates };
    await ctx.db.patch(run._id, runUpdates);
    if (!args.greeting) await recordMeeting(ctx, updatedRun, pack, after, next ?? dialogue, args.utterance, now);
    if (completed || !next) await endRun(ctx, updatedRun, completed ? "completed" : "closed", now);
    if (completed) {
      const mission = pack.missions.find(mission => mission.id === next.run.missionId);
      if (mission?.outcomeKey && mission.criterionKey && mission.variantKey) {
        await recordLearnerOutcome(ctx, {
          learningProfileId: profile._id,
          source: "life",
          sourceSessionId: run.runKey,
          sourceTurnId: args.turnId,
          outcomeKey: mission.outcomeKey,
          criterionKey: mission.criterionKey,
          variantKey: mission.variantKey,
          rubricVersion: 1,
          attemptedAt: now,
          promptModality: "written",
          responseModality: "typed",
          support: "none",
          result: "met",
        });
      }
    }
    await recordEngagement(ctx, {
      profile, packId: pack.id, date: await advanceLearnerDay(ctx, profile, now), now, activeSeconds: 0,
      missionCompleted: completed, freeTalk: !args.greeting && dialogue.mode === "free_talk",
    });
    const updatedSave = { stateJson: JSON.stringify(after), version: save.version + 1 };
    // The client queues clock ticks during generation. The next checkpoint accounts
    // for the time since the prior checkpoint, including ticks from this interval.
    await ctx.db.patch(save._id, { ...updatedSave, pendingTurn: undefined });
    await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: args.claimId });
    return { ...updatedSave, resultJson, latencyMs: args.latencyMs };
  },
});

export const releaseTurn = internalMutation({
  args: leaseArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const save = await findSave(ctx, args.learningProfileId, args.packId);
    if (!ownsTurnLease(save, args)) return null;
    await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: args.claimId });
    await ctx.db.patch(save._id, { pendingTurn: undefined });
    return null;
  },
});
