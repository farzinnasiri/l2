"use node";
import { ConvexError, v } from "convex/values";
import { action, internalAction } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { boundedText } from "../../platform/ai/access";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { episodePackById } from "../../../src/domains/life-episode/packs";
import type { Episode } from "../../../src/domains/life-episode/model";
import { missionTurnPrompt, missionTurnSchema } from "./prompts/mission-turn.prompt";
import { memoryWriterPrompt, memoryWriterSchema } from "./prompts/memory-writer.prompt";

export const turn = action({
  args: { learningProfileId: v.id("learningProfiles"), packId: v.string(), version: v.number(), turnId: v.string(), utterance: v.string(), greeting: v.boolean() },
  returns: v.object({ stateJson: v.string(), version: v.number(), resultJson: v.string(), latencyMs: v.number() }),
  handler: async (ctx, args): Promise<{ stateJson: string; version: number; resultJson: string; latencyMs: number }> => {
    const pack = episodePackById(args.packId);
    if (!pack?.game) throw new ConvexError("Pack unavailable");
    const utterance = args.greeting ? "" : boundedText(args.utterance, "Reply", 1200);
    const turnId = boundedText(args.turnId, "Turn", 100);
    const profile = await ctx.runQuery(internal.domains.learning_profile.interface.getStored, { learningProfileId: args.learningProfileId });
    if (!profile || profile.language !== pack.language || profile.setupStatus !== "completed") throw new ConvexError("A matching learning profile is required");
    const prepared = await ctx.runMutation(internal.domains.life_episode.interface.prepareTurn, { ...args, utterance, turnId });
    if (prepared.replayJson) return { stateJson: prepared.stateJson, version: prepared.version, resultJson: prepared.replayJson, latencyMs: 0 };
    const state = JSON.parse(prepared.stateJson) as Episode;
    let claimId;
    const started = performance.now();
    let usageJson: string | undefined;
    try {
      const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, { learningProfileId: args.learningProfileId, capability: "life_episode_turn", accessKey: `life:${profile.userId}:${pack.id}:${state.encounter!.runId}:${turnId}` });
      if (!reservation.acquired) throw new ConvexError("This conversation turn is already running");
      claimId = reservation.claimId;
      const result = await withL2AiTrace({ actorId: String(profile.userId), feature: "life_mission_turn", sessionId: `${profile._id}:${state.day}`, properties: { "life.learning_profile_id": String(profile._id), "life.pack_id": pack.id, "life.mission": state.encounter!.missionId, "life.stage": state.encounter!.beat, "life.greeting": args.greeting } },
        async () => structuredOutput(missionTurnSchema, missionTurnPrompt(pack, state, JSON.parse(prepared.memoryJson), utterance, args.greeting), { model: "lifeEncounterTurn", name: "life_mission_turn", accessPlanKey: reservation.profile.accessPlanKey, timeoutMs: 18000, maxRetries: 0, maxTokens: 1600, onUsage: usage => { if (usage) usageJson = JSON.stringify(usage); } }));
      const latencyMs = Math.round(performance.now() - started), resultJson = JSON.stringify(result);
      const saved = await ctx.runMutation(internal.domains.life_episode.interface.commitTurn, { learningProfileId: args.learningProfileId, packId: args.packId, version: prepared.version, turnId, utterance, greeting: args.greeting, resultJson, latencyMs, ...(usageJson ? { usageJson } : {}), accessPlanKey: reservation.profile.accessPlanKey, claimId });
      return { ...saved, resultJson, latencyMs };
    } catch (error) {
      if (claimId) await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId });
      await ctx.runMutation(internal.domains.life_episode.interface.releaseTurn, { learningProfileId: args.learningProfileId, packId: args.packId, turnId });
      throw error;
    }
  },
});
export const writeMemory = internalAction({
  args: { runId: v.id("lifeMissionRuns") }, returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const context = await ctx.runMutation(internal.domains.life_episode.interface.memoryContext, args);
    if (!context) return null;
    const started = performance.now();
    let usageJson: string | undefined;
    try {
      const result = await withL2AiTrace({ actorId: String(context.learningProfileId), feature: "life_character_memory", sessionId: String(args.runId), properties: { "life.learning_profile_id": String(context.learningProfileId) } },
        async () => structuredOutput(memoryWriterSchema, memoryWriterPrompt(JSON.parse(context.transcriptJson)), { model: "lifeMemory", name: "life_character_memory", accessPlanKey: context.accessPlanKey, timeoutMs: 12000, maxRetries: 0, maxTokens: 600, onUsage: usage => { if (usage) usageJson = JSON.stringify(usage); } }));
      await ctx.runMutation(internal.domains.life_episode.interface.storeMemory, { ...args, memoriesJson: JSON.stringify(result.memories.slice(0, 3)), failed: false, ...(usageJson ? { usageJson } : {}), latencyMs: Math.round(performance.now() - started) });
    } catch {
      await ctx.runMutation(internal.domains.life_episode.interface.storeMemory, { ...args, memoriesJson: "[]", failed: true, latencyMs: Math.round(performance.now() - started) });
    }
    return null;
  },
});
