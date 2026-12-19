"use node";

import type { ApiFromModules } from "convex/server";
import { ConvexError, v, type Infer } from "convex/values";
import { action, internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { boundedText } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import type { LifeGameState } from "../../../shared/life-episode/game_model";
import { lifeWorldPackById } from "../../../shared/life-episode/packs";
import { lifeTurnPrompt, lifeTurnSchema } from "./prompts/life-turn.prompt";
import { lifeMemoryPrompt, lifeMemorySchema } from "./prompts/life-memory.prompt";
import { talkArgs, talkResultValidator } from "./tables";

const lifeInternal = (internal as typeof internal & ApiFromModules<{
  "domains/life_episode/interface": typeof import("./interface");
  "domains/life_episode/memory": typeof import("./memory");
}>).domains.life_episode;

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
      const result = await withL2AiTrace(ctx, {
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
      const { candidates } = await withL2AiTrace(ctx, {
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
