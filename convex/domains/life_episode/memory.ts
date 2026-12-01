import { makeFunctionReference } from "convex/server";
import { v, type Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import { internalMutation, type MutationCtx, type QueryCtx } from "../../_generated/server";
import type { LifeDialogueSession, LifeGameState } from "../../../src/domains/life-episode/game-model";
import type { LifeWorldPack } from "../../../src/domains/life-episode/world-pack";
import { memoryFactValidator } from "./tables";

type ReadCtx = QueryCtx | MutationCtx;
type MemoryFact = Infer<typeof memoryFactValidator>;

export const memoryCandidateValidator = v.object({
  kind: v.union(v.literal("fact"), v.literal("thread")),
  text: v.string(),
  evidence: v.string(),
  salience: v.number(),
});

const writeMemoryJob = makeFunctionReference<"action", {
  runId: Id<"lifeMissionRuns">;
  attempt: number;
}, null>("domains/life_episode/actions_interface:writeMemory");

export function scheduleMemory(ctx: MutationCtx, runId: Id<"lifeMissionRuns">, attempt = 1) {
  return ctx.scheduler.runAfter(attempt === 1 ? 0 : 10_000 * (attempt - 1), writeMemoryJob, { runId, attempt });
}

export async function findMemory(ctx: ReadCtx, learningProfileId: Id<"learningProfiles">, packId: string, characterId: string) {
  return await ctx.db.query("lifeCharacterMemories").withIndex("by_profile_pack_character", q => q
    .eq("learningProfileId", learningProfileId).eq("packId", packId).eq("characterId", characterId)).unique();
}

function boundedMemories(facts: MemoryFact[], limit: number) {
  const unique = [...new Map(facts.map(fact => [fact.text.normalize().toLowerCase(), fact])).values()];
  const recent = [...unique].sort((a, b) => b.at - a.at).slice(0, Math.min(5, limit));
  const salient = [...unique].sort((a, b) => b.salience - a.salience || b.at - a.at);
  return [...new Set([...recent, ...salient])].slice(0, limit);
}

export async function recordMeeting(ctx: MutationCtx, run: Doc<"lifeMissionRuns">, pack: LifeWorldPack, state: LifeGameState, dialogue: LifeDialogueSession, utterance: string, now: number) {
  const relationship = state.relationships[run.characterId];
  if (!relationship) return;
  const memory = await findMemory(ctx, run.learningProfileId, run.packId, run.characterId);
  const mission = dialogue.mode === "mission" ? pack.missions.find(entry => entry.id === dialogue.run.missionId) : undefined;
  const facts = [...(memory?.facts ?? [])];
  if (dialogue.mode === "mission" && mission && dialogue.run.status === "completed") {
    const specifics = Object.values(dialogue.run.parameters).join(", ");
    facts.push({
      text: [mission.title, dialogue.run.outcome, specifics].filter(Boolean).join(" · ").slice(0, 300),
      evidence: utterance.slice(0, 240),
      salience: 2,
      at: now,
    });
  }
  const data = { ...relationship, facts: boundedMemories(facts, 18), updatedAt: now };
  if (memory) await ctx.db.patch(memory._id, data);
  else await ctx.db.insert("lifeCharacterMemories", {
    learningProfileId: run.learningProfileId, packId: run.packId, characterId: run.characterId,
    ...data, openThreads: [], episodeLog: [],
  });
}

function lineSpeakerId(line: Doc<"lifeMissionRuns">["transcript"][number]): string {
  return "speakerId" in line ? line.speakerId : line.speaker;
}

export async function endRun(
  ctx: MutationCtx, run: Doc<"lifeMissionRuns">, status: "closed" | "completed", now: number,
) {
  if (run.status !== "active") return;
  const learnerTurns = run.transcript.filter(line => lineSpeakerId(line) === "learner").length;
  const shouldWrite = learnerTurns >= (status === "completed" ? 1 : 2);
  await ctx.db.patch(run._id, { status, endedAt: now, memoryStatus: shouldWrite ? "pending" : "done" });
  if (learnerTurns > 0) {
    const memory = await findMemory(ctx, run.learningProfileId, run.packId, run.characterId);
    if (memory) await ctx.db.patch(memory._id, {
      episodeLog: [...memory.episodeLog, {
        runId: run.runKey,
        text: [`Day ${run.day}`, run.missionId ?? "free talk", run.outcome ?? status].join(" · "),
        at: now,
      }].slice(-12),
      updatedAt: now,
    });
  }
  if (shouldWrite) await scheduleMemory(ctx, run._id);
}

export const claimMemoryJob = internalMutation({
  args: { runId: v.id("lifeMissionRuns"), attempt: v.number() },
  returns: v.union(v.null(), v.object({
    userId: v.id("users"),
    learningProfileId: v.id("learningProfiles"),
    packId: v.string(),
    characterId: v.string(),
    language: v.string(),
    utterances: v.array(v.string()),
    accessPlanKey: v.optional(v.string()),
  })),
  handler: async (ctx, { runId, attempt }) => {
    const run = await ctx.db.get(runId);
    if (!run || run.status === "active" || run.memoryStatus !== (attempt === 1 ? "pending" : "error")) return null;
    const profile = await ctx.db.get(run.learningProfileId);
    if (!profile) return null;
    await ctx.db.patch(runId, { memoryStatus: "writing" });
    return {
      userId: profile.userId, learningProfileId: profile._id, language: profile.language, characterId: run.characterId,
      packId: run.packId, accessPlanKey: run.accessPlanKey,
      utterances: run.transcript.filter(line => lineSpeakerId(line) === "learner").slice(-16).map(line => line.text),
    };
  },
});

export const finishMemoryJob = internalMutation({
  args: {
    runId: v.id("lifeMissionRuns"),
    attempt: v.number(),
    candidates: v.union(v.null(), v.array(memoryCandidateValidator)),
  },
  returns: v.null(),
  handler: async (ctx, { runId, attempt, candidates }) => {
    const run = await ctx.db.get(runId);
    if (!run || run.memoryStatus !== "writing") return null;
    if (!candidates) {
      await ctx.db.patch(runId, { memoryStatus: "error" });
      if (attempt < 3) await scheduleMemory(ctx, runId, attempt + 1);
      return null;
    }
    const memory = await findMemory(ctx, run.learningProfileId, run.packId, run.characterId);
    if (memory) {
      const now = Date.now();
      const utterances = run.transcript.filter(line => lineSpeakerId(line) === "learner").map(line => line.text.normalize());
      const accepted = candidates.slice(0, 3).flatMap(candidate => {
        const evidence = candidate.evidence.trim().normalize();
        const text = candidate.text.trim().slice(0, 300);
        if (!text || evidence.length < 4 || evidence.length > 240 ||
          !utterances.some(utterance => utterance.includes(evidence))) return [];
        return [{ kind: candidate.kind, fact: {
          text, evidence, salience: candidate.salience > 1 ? 2 : 1, at: now,
        } }];
      });
      await ctx.db.patch(memory._id, {
        facts: boundedMemories([...memory.facts, ...accepted.filter(entry => entry.kind === "fact").map(entry => entry.fact)], 18),
        openThreads: boundedMemories([...memory.openThreads, ...accepted.filter(entry => entry.kind === "thread").map(entry => entry.fact)], 8),
        updatedAt: now,
      });
    }
    await ctx.db.patch(runId, { memoryStatus: "done" });
    return null;
  },
});
