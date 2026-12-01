"use node";

import type { ApiFromModules } from "convex/server";
import { ConvexError, v, type Infer } from "convex/values";
import { action, internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { boundedText } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { encounterTurnPrompt, encounterTurnSchema } from "./prompts/encounter-turn.prompt";
import { FEATURES } from "../../../src/constants/features";
import { turnPermissions } from "../../../src/domains/life-episode/content";
import type { TurnResult } from "../../../src/domains/life-episode/model";
import type { LifeGameState } from "../../../src/domains/life-episode/game-model";
import { lifeWorldPackById } from "../../../src/domains/life-episode/packs";
import { lifeTurnPrompt, lifeTurnSchema } from "./prompts/life-turn.prompt";
import { lifeMemoryPrompt, lifeMemorySchema } from "./prompts/life-memory.prompt";
import { talkArgs, talkResultValidator } from "./tables";

const lifeInternal = (internal as typeof internal & ApiFromModules<{
  "domains/life_episode/interface": typeof import("./interface");
  "domains/life_episode/memory": typeof import("./memory");
}>).domains.life_episode;

const cast = v.union(v.literal("rita"), v.literal("davide"), v.literal("nino"), v.literal("chiara"));
const beat = v.union(v.literal("shopping"), v.literal("quantity"), v.literal("extra"), v.literal("hello"), v.literal("delivery"), v.literal("collect"), v.literal("order"), v.literal("company"), v.literal("resume"));

export const turn = action({
  args: {
    learningProfileId: v.id("learningProfiles"), episodeId: v.string(), turnId: v.string(),
    encounterId: v.union(v.literal("market"), v.literal("call"), v.literal("parcel"), v.literal("lunch")),
    beat, slowed: v.boolean(), seed: v.number(), name: v.string(), items: v.array(v.string()),
    history: v.array(v.object({ speaker: v.union(cast, v.literal("learner")), it: v.string(), en: v.string() })),
    utterance: v.string(),
  },
  returns: v.object({
    npcLines: v.array(v.object({ speakerId: cast, it: v.string(), en: v.string() })),
    learnerMove: v.string(), facts: v.array(v.string()), proposedOutcome: v.union(v.string(), v.null()),
    npcMood: v.union(v.literal("neutral"), v.literal("warm"), v.literal("impatient"), v.literal("confused")),
    languageNote: v.union(v.object({ learnerSaid: v.string(), better: v.string(), why: v.string() }), v.null()),
  }),
  handler: async (ctx, args): Promise<TurnResult> => {
    if (!FEATURES.LIFE_EPISODE_ENABLED) throw new ConvexError("Episode unavailable");
    const utterance = boundedText(args.utterance, "Reply", 1200);
    const episodeId = boundedText(args.episodeId, "Episode", 100);
    const turnId = boundedText(args.turnId, "Turn", 100);
    const name = boundedText(args.name, "Name", 32);
    const profile = await ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId: args.learningProfileId });
    if (!profile || profile.language !== "it" || profile.setupStatus !== "completed") throw new ConvexError("An Italian learning profile is required.");
    if (args.history.length > 12 || args.history.some(l => l.it.length > 1200 || l.en.length > 1200) || args.items.length > 2) throw new ConvexError("Encounter context is too large.");
    const validBeats = { market: ["shopping", "quantity", "extra"], call: ["hello", "delivery"], parcel: ["collect"], lunch: ["order", "company", "resume"] };
    if (!validBeats[args.encounterId].includes(args.beat)) throw new ConvexError("Invalid encounter beat.");
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: args.learningProfileId, capability: "life_episode_turn",
      accessKey: `life:${profile.userId}:${episodeId}:${turnId}`,
    });
    // Ephemeral turns have no stored reply to replay. Never regenerate under a consumed claim.
    if (!reservation.acquired) throw new ConvexError("This reply was already handled. Send a new reply.");
    try {
      const result = await withL2AiTrace({
        actorId: String(profile.userId), feature: "life_encounter_turn", sessionId: episodeId,
        properties: { "life.learning_profile_id": String(profile._id), "life.encounter": args.encounterId, "life.beat": args.beat },
      }, async () => await structuredOutput(encounterTurnSchema, encounterTurnPrompt({
        encounterId: args.encounterId, beat: args.beat,
        band: (profile.proficiency ?? 1) <= 2 ? "low" : (profile.proficiency ?? 1) <= 4 ? "mid" : "high",
        slowed: args.slowed, name, seed: args.seed, items: args.items.filter(i => ["item:pomodori", "item:basilico"].includes(i)),
        history: args.history, utterance,
      }), {
        model: "lifeEncounterTurn", name: "life_encounter_turn", accessPlanKey: reservation.profile.accessPlanKey,
        timeoutMs: 18_000, maxRetries: 0, maxTokens: 1800,
      }));
      const allowed = turnPermissions(args.encounterId, args.beat);
      const response = {
        ...result,
        npcLines: result.npcLines.filter(l => allowed.cast.includes(l.speakerId)).slice(0, 2).map(l => ({ ...l, it: l.it.slice(0, 350), en: l.en.slice(0, 400) })),
        facts: result.facts.filter(f => allowed.facts.includes(f)),
        proposedOutcome: result.proposedOutcome && allowed.outcomes.includes(result.proposedOutcome) ? result.proposedOutcome : null,
      };
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      return response;
    } catch (error) {
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      throw error;
    }
  },
});

export const talkTurn = action({
  args: talkArgs,
  returns: talkResultValidator,
  handler: async (ctx, args): Promise<Infer<typeof talkResultValidator>> => {
    const startedAt = Date.now();
    const turn = {
      ...args,
      turnId: boundedText(args.turnId, "Turn", 100),
      dialogueId: boundedText(args.dialogueId, "Dialogue", 100),
      utterance: args.greeting ? "" : boundedText(args.utterance, "Reply", 1200),
    };
    if (args.greeting && args.utterance.trim()) throw new ConvexError("A greeting cannot contain a learner reply");
    const prepared = await ctx.runMutation(lifeInternal.interface.prepareTurn, turn);
    if (prepared.kind === "replay") {
      const { stateJson, version, resultJson, latencyMs } = prepared;
      return { stateJson, version, resultJson, latencyMs };
    }
    const lease = {
      learningProfileId: turn.learningProfileId, packId: turn.packId, version: turn.version,
      turnId: turn.turnId, leaseAt: prepared.leaseAt, claimId: prepared.claimId,
    };
    try {
      const pack = lifeWorldPackById(turn.packId);
      const state = JSON.parse(prepared.stateJson) as LifeGameState;
      const dialogue = state.dialogue;
      const character = pack?.characters.find(entry => entry.id === dialogue?.characterId);
      if (!pack || !dialogue || !character) throw new ConvexError("Life character is unavailable");
      const result = await withL2AiTrace({
        actorId: String(prepared.userId), feature: "life_encounter_turn", sessionId: dialogue.id,
        properties: {
          "life.learning_profile_id": String(turn.learningProfileId), "life.pack_id": pack.id,
          "life.mode": dialogue.mode, "life.character_id": character.id,
        },
      }, () => structuredOutput(lifeTurnSchema, lifeTurnPrompt({
        pack, state, dialogue, character, memoryJson: prepared.memoryJson,
        utterance: turn.utterance, greeting: turn.greeting,
      }), {
        model: "lifeEncounterTurn", name: "life_encounter_turn", accessPlanKey: prepared.accessPlanKey,
        timeoutMs: 14_000, maxRetries: 0, maxTokens: 1800,
      }));
      return await ctx.runMutation(lifeInternal.interface.commitTurn, {
        ...turn, ...lease, result, accessPlanKey: prepared.accessPlanKey, latencyMs: Date.now() - startedAt,
      });
    } catch (error) {
      await ctx.runMutation(lifeInternal.interface.releaseTurn, lease);
      throw error;
    }
  },
});

export const writeMemory = internalAction({
  args: { runId: v.id("lifeMissionRuns"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const source = await ctx.runMutation(lifeInternal.memory.claimMemoryJob, args);
    if (!source) return null;
    try {
      const character = lifeWorldPackById(source.packId)?.characters.find(entry => entry.id === source.characterId);
      if (!character) throw new ConvexError("Life character is unavailable");
      const { candidates } = await withL2AiTrace({
        actorId: String(source.userId), feature: "life_memory", sessionId: String(args.runId),
        properties: {
          "life.learning_profile_id": String(source.learningProfileId), "life.pack_id": source.packId,
          "life.character_id": source.characterId, "life.memory_attempt": args.attempt,
        },
      }, () => structuredOutput(lifeMemorySchema, lifeMemoryPrompt({
        language: source.language, characterName: character.name, utterances: source.utterances,
      }), {
        model: "lifeMemory", name: "life_memory", accessPlanKey: source.accessPlanKey,
        timeoutMs: 12_000, maxRetries: 0, maxTokens: 1000,
      }));
      await ctx.runMutation(lifeInternal.memory.finishMemoryJob, { ...args, candidates: candidates.slice(0, 3) });
    } catch (error) {
      await ctx.runMutation(lifeInternal.memory.finishMemoryJob, { ...args, candidates: null });
      throw error;
    }
    return null;
  },
});
