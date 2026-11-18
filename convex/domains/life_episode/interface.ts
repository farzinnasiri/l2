import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { requireCompletedLearningProfile } from "../learning_profile/ownership";
import { episodePackById } from "../../../src/domains/life-episode/packs";
import { createEpisode, episodeReducer, learnerDaySeed, missionPermissions } from "../../../src/domains/life-episode/engine";
import { missionFor } from "../../../src/domains/life-episode/episode-pack";
import type { Episode } from "../../../src/domains/life-episode/model";
import { FEATURES } from "../../../src/constants/features";
import { replayPlayerEvents } from "./commands";
import { missionTurnSchema } from "./prompts/mission-turn.prompt";
import { boundedMemories, familiarity } from "./memory";
import { emitSuccess } from "../../platform/observability/wide_events";

const saveArgs = { learningProfileId: v.id("learningProfiles"), packId: v.string() };
export const saveView = v.object({ stateJson: v.string(), version: v.number() });
async function ownedPack(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">, packId: string) {
  if (!FEATURES.LIFE_EPISODE_ENABLED) throw new ConvexError("Episode unavailable");
  const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
  const pack = episodePackById(packId);
  if (!pack?.game || pack.language !== learningProfile.language) throw new ConvexError("A matching learning profile is required");
  return { profile: learningProfile, pack };
}
async function getSave(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">, packId: string) {
  return ctx.db.query("lifeSaves").withIndex("by_profile_pack", q => q.eq("learningProfileId", learningProfileId).eq("packId", packId)).unique();
}
async function getRun(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">, packId: string, runKey: string) {
  return ctx.db.query("lifeMissionRuns").withIndex("by_profile_pack_run", q => q.eq("learningProfileId", learningProfileId).eq("packId", packId).eq("runKey", runKey)).unique();
}
async function getMemory(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">, packId: string, characterId: string) {
  return ctx.db.query("lifeCharacterMemories").withIndex("by_profile_pack_character", q => q.eq("learningProfileId", learningProfileId).eq("packId", packId).eq("characterId", characterId)).unique();
}
async function syncRun(ctx: MutationCtx, save: Doc<"lifeSaves">, state: Episode) {
  const e = state.encounter; if (!e) return;
  const run = state.board.find(r => r.id === e.runId); if (!run || run.status === "available") return;
  const pack = episodePackById(state.packId)!, m = missionFor(pack, e.missionId)!;
  let stored = await getRun(ctx, save.learningProfileId, save.packId, run.id);
  const payload = { status: run.status, parameters: run.parameters, complication: run.complication, transcript: e.lines.slice(-24), phrases: run.phrases.slice(-8), outcome: run.outcome, spentCents: run.spentCents, review: state.notes.filter(note => e.lines.some(line => line.speaker === "learner" && line.text.includes(note.learnerSaid))).slice(-2) };
  if (!stored) {
    const id = await ctx.db.insert("lifeMissionRuns", { ...payload, learningProfileId: save.learningProfileId, packId: save.packId, runKey: run.id, day: state.day, missionId: m.id, characterId: m.characterId, receipts: [], memoryStatus: "pending", startedAt: Date.now() });
    stored = (await ctx.db.get(id))!;
  } else await ctx.db.patch(stored._id, payload);
  if (run.status !== "active" && !stored.endedAt) {
    const now = Date.now();
    await ctx.db.patch(stored._id, { endedAt: now });
    const memory = await getMemory(ctx, save.learningProfileId, save.packId, m.characterId);
    const meetings = (memory?.meetings ?? 0) + 1;
    const deterministic = [
      { text: `Learner's chosen name: ${state.name}`, evidence: `Chosen name: ${state.name}`, salience: 1, at: now },
      ...(run.status === "completed" && m.rewards.length ? [{ text: `Day ${state.day}: obtained ${m.rewards.map(r => r.label.replace(/\{([^}]+)\}/g, (_, key: string) => run.parameters[key] ?? key)).join(", ")}`, evidence: `Completed mission ${m.id}`, salience: 0.8, at: now }] : []),
    ];
    const memoryData = { familiarity: familiarity(meetings), meetings, warmth: state.relationships[m.characterId]?.warmth ?? 0, facts: boundedMemories([...(memory?.facts ?? []), ...deterministic]), openThreads: memory?.openThreads ?? [], episodeLog: [...(memory?.episodeLog ?? []), { runId: run.id, text: `Day ${state.day}: ${m.title} (${run.status})`, at: now }].slice(-12), updatedAt: now };
    if (memory) await ctx.db.patch(memory._id, memoryData);
    else await ctx.db.insert("lifeCharacterMemories", { ...memoryData, learningProfileId: save.learningProfileId, packId: save.packId, characterId: m.characterId });
    if (e.lines.some(l => l.speaker === "learner")) await ctx.scheduler.runAfter(0, internal.domains.life_episode.mission_actions_interface.writeMemory, { runId: stored._id });
    else await ctx.db.patch(stored._id, { memoryStatus: "done" });
    await emitSuccess(ctx, "life_episode_interaction", String(save.learningProfileId), { "episode.action": "mission_finished", "episode.pack": pack.id, "episode.encounter": m.id, "episode.phase": run.status });
  }
}
export const openDay = mutation({
  args: saveArgs, returns: saveView,
  handler: async (ctx, args) => {
    const { profile, pack } = await ownedPack(ctx, args.learningProfileId, args.packId);
    const stored = await getSave(ctx, args.learningProfileId, args.packId);
    if (stored) {
      const state = JSON.parse(stored.stateJson) as Episode;
      if (state.phase !== "postcard") return { stateJson: stored.stateJson, version: stored.version };
      state.band = (profile.proficiency ?? 1) <= 2 ? "low" : (profile.proficiency ?? 1) <= 4 ? "mid" : "high";
      const next = episodeReducer(pack, state, { type: "next_day" });
      const stateJson = JSON.stringify(next), version = stored.version + 1;
      await ctx.db.patch(stored._id, { stateJson, version, updatedAt: Date.now() });
      return { stateJson, version };
    }
    const state = createEpisode(pack, learnerDaySeed(String(profile._id), pack.id, 1), profile.proficiency ?? 1);
    const stateJson = JSON.stringify(state);
    await ctx.db.insert("lifeSaves", { ...args, stateJson, version: 0, updatedAt: Date.now() });
    return { stateJson, version: 0 };
  },
});
export const checkpoint = mutation({
  args: { ...saveArgs, version: v.number(), eventsJson: v.string() }, returns: saveView,
  handler: async (ctx, args) => {
    const { pack } = await ownedPack(ctx, args.learningProfileId, args.packId);
    const save = await getSave(ctx, args.learningProfileId, args.packId);
    if (!save || save.version !== args.version) throw new ConvexError("Day changed in another tab. Reload to resume the saved day.");
    if (save.pendingTurn && save.pendingTurn.at > Date.now() - 35000) throw new ConvexError("A conversation turn is still running");
    const checkpoints: Episode[] = [];
    let lastKey = "";
    const state = replayPlayerEvents(pack, JSON.parse(save.stateJson) as Episode, args.eventsJson, step => {
      const key = step.encounter ? `${step.encounter.runId}:${step.encounter.turn}:${step.phase}:${step.encounter.lines.length}` : "";
      if (key && key !== lastKey) checkpoints.push(step);
      lastKey = key;
    });
    for (const step of checkpoints) await syncRun(ctx, save, step);
    const stateJson = JSON.stringify(state), version = save.version + 1;
    await ctx.db.patch(save._id, { stateJson, version, updatedAt: Date.now(), pendingTurn: undefined });
    return { stateJson, version };
  },
});
export const prepareTurn = internalMutation({
  args: { ...saveArgs, version: v.number(), turnId: v.string(), utterance: v.string(), greeting: v.boolean() },
  returns: v.object({ stateJson: v.string(), memoryJson: v.string(), replayJson: v.union(v.string(), v.null()), version: v.number() }),
  handler: async (ctx, args) => {
    await ownedPack(ctx, args.learningProfileId, args.packId);
    const save = await getSave(ctx, args.learningProfileId, args.packId);
    if (!save) throw new ConvexError("Open a day first");
    const state = JSON.parse(save.stateJson) as Episode;
    const run = state.encounter ? await getRun(ctx, args.learningProfileId, args.packId, state.encounter.runId) : null;
    const replay = run?.receipts.find(r => r.turnId === args.turnId);
    if (replay) {
      if (replay.utterance !== args.utterance) throw new ConvexError("A turn id cannot be reused for different speech");
      return { stateJson: save.stateJson, memoryJson: "null", replayJson: replay.resultJson, version: save.version };
    }
    if (save.version !== args.version) throw new ConvexError("Day changed in another tab. Reload to resume the saved day.");
    if (!state.encounter || state.phase !== "encounter" || (args.greeting && state.encounter.greeted)) throw new ConvexError("No pending conversation turn");
    if (save.pendingTurn && save.pendingTurn.at > Date.now() - 35000) throw new ConvexError("A conversation turn is still running");
    await ctx.db.patch(save._id, { pendingTurn: { id: args.turnId, at: Date.now() } });
    const pack = episodePackById(args.packId)!, characterId = missionFor(pack, state.encounter.missionId)!.characterId;
    const memory = await getMemory(ctx, args.learningProfileId, args.packId, characterId);
    return { stateJson: save.stateJson, memoryJson: JSON.stringify(memory ? { familiarity: memory.familiarity, warmth: memory.warmth, facts: memory.facts.map(f => f.text), openThreads: memory.openThreads.map(f => f.text), episodeLog: memory.episodeLog.slice(-3) } : null), replayJson: null, version: save.version };
  },
});
export const commitTurn = internalMutation({
  args: { ...saveArgs, version: v.number(), turnId: v.string(), utterance: v.string(), greeting: v.boolean(), resultJson: v.string(), latencyMs: v.number(), usageJson: v.optional(v.string()), accessPlanKey: v.string(), claimId: v.id("coachAccessClaims") }, returns: saveView,
  handler: async (ctx, args) => {
    const { pack } = await ownedPack(ctx, args.learningProfileId, args.packId);
    const save = await getSave(ctx, args.learningProfileId, args.packId);
    if (!save || save.version !== args.version || save.pendingTurn?.id !== args.turnId) throw new ConvexError("Conversation changed before the reply arrived");
    let state = JSON.parse(save.stateJson) as Episode;
    const parsed = missionTurnSchema.parse(JSON.parse(args.resultJson));
    const allowed = missionPermissions(pack, state);
    const response = { ...parsed, npcLines: parsed.npcLines.filter(l => allowed.cast.includes(l.speakerId)).slice(0, 1).map(l => ({ ...l, text: l.text.slice(0, 450), translation: l.translation.slice(0, 500) })), facts: parsed.facts.filter(f => allowed.facts.includes(f)), proposedOutcome: parsed.proposedOutcome && allowed.outcomes.includes(parsed.proposedOutcome) ? parsed.proposedOutcome : null };
    const runKey = state.encounter!.runId;
    state = episodeReducer(pack, state, args.greeting ? { type: "npc_greeting", result: response } : { type: "reply", text: args.utterance, result: response });
    await syncRun(ctx, save, state);
    const run = await getRun(ctx, args.learningProfileId, args.packId, runKey);
    if (run) await ctx.db.patch(run._id, { receipts: [...run.receipts, { turnId: args.turnId, utterance: args.utterance, resultJson: JSON.stringify(response), latencyMs: args.latencyMs, ...(args.usageJson ? { usageJson: args.usageJson } : {}) }].slice(-24), accessPlanKey: args.accessPlanKey });
    const stateJson = JSON.stringify(state), version = save.version + 1;
    await ctx.db.patch(save._id, { stateJson, version, pendingTurn: undefined, updatedAt: Date.now() });
    // Access consumption and persisted outcome share a transaction; a retry replays the receipt.
    await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: args.claimId });
    return { stateJson, version };
  },
});
export const releaseTurn = internalMutation({
  args: { ...saveArgs, turnId: v.string() }, returns: v.null(),
  handler: async (ctx, args) => {
    const save = await getSave(ctx, args.learningProfileId, args.packId);
    if (save?.pendingTurn?.id === args.turnId) await ctx.db.patch(save._id, { pendingTurn: undefined });
    return null;
  },
});
export const memoryContext = internalMutation({
  args: { runId: v.id("lifeMissionRuns") }, returns: v.union(v.object({ transcriptJson: v.string(), learningProfileId: v.id("learningProfiles"), accessPlanKey: v.string() }), v.null()),
  handler: async (ctx, args) => {
    const run = await ctx.db.get(args.runId);
    if (!run || run.status === "active" || run.memoryStatus !== "pending") return null;
    await ctx.db.patch(run._id, { memoryStatus: "writing" });
    return { transcriptJson: JSON.stringify(run.transcript), learningProfileId: run.learningProfileId, accessPlanKey: run.accessPlanKey ?? "base" };
  },
});
export const storeMemory = internalMutation({
  args: { runId: v.id("lifeMissionRuns"), memoriesJson: v.string(), latencyMs: v.number(), usageJson: v.optional(v.string()), failed: v.boolean() }, returns: v.null(),
  handler: async (ctx, args) => {
    const run = await ctx.db.get(args.runId);
    if (!run || run.memoryStatus !== "writing") return null;
    const memory = await getMemory(ctx, run.learningProfileId, run.packId, run.characterId);
    if (memory && !args.failed) {
      const candidates = JSON.parse(args.memoriesJson) as { kind: "fact" | "thread"; evidence: string; salience: number }[];
      const accepted = candidates.slice(0, 3).filter(c => c.evidence.length >= 3 && c.evidence.length <= 240 && Number.isFinite(c.salience) && run.transcript.some(l => l.speaker === "learner" && l.text.includes(c.evidence))).map(c => ({ text: c.evidence, evidence: c.evidence, salience: Math.min(1, Math.max(0, c.salience)), at: Date.now(), kind: c.kind }));
      const fact = (f: typeof accepted[number]) => ({ text: f.text, evidence: f.evidence, salience: f.salience, at: f.at });
      await ctx.db.patch(memory._id, { facts: boundedMemories([...memory.facts, ...accepted.filter(c => c.kind === "fact").map(fact)]), openThreads: boundedMemories([...memory.openThreads, ...accepted.filter(c => c.kind === "thread").map(fact)], 8), updatedAt: Date.now() });
    }
    await ctx.db.patch(run._id, { memoryStatus: args.failed ? "error" : "done", memoryLatencyMs: args.latencyMs, ...(args.usageJson ? { memoryUsageJson: args.usageJson } : {}) });
    return null;
  },
});
/** Read-only diagnostics used by the game report; authenticated ownership is the same as gameplay. */
export const dayEvidence = internalQuery({
  args: saveArgs, returns: v.string(),
  handler: async (ctx, args) => {
    await ownedPack(ctx, args.learningProfileId, args.packId);
    const runs = await ctx.db.query("lifeMissionRuns").withIndex("by_profile_pack_run", q => q.eq("learningProfileId", args.learningProfileId).eq("packId", args.packId)).order("desc").take(16);
    return JSON.stringify(runs.map(r => ({ run: r.runKey, status: r.status, memory: r.memoryStatus, memoryLatencyMs: r.memoryLatencyMs, turns: r.receipts.map(t => ({ latencyMs: t.latencyMs, usage: t.usageJson ? JSON.parse(t.usageJson) : null })), memoryUsage: r.memoryUsageJson ? JSON.parse(r.memoryUsageJson) : null, review: r.review })));
  },
});
