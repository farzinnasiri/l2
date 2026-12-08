import type { Infer } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import type {
  l2RunActivityValidator,
  l2RunDecisionValidator,
  l2RunFactsValidator,
  l2RunTriggerValidator,
} from "../../schemaValidators";
import { L2_RUN_ACTIVITIES, runActivityLine } from "../../../shared/coaching/run_activity";

export type L2RunTrigger = Infer<typeof l2RunTriggerValidator>;
export type L2RunActivity = Infer<typeof l2RunActivityValidator>;
export type L2RunFacts = Infer<typeof l2RunFactsValidator>;
export type L2RunDecision = Infer<typeof l2RunDecisionValidator>;

L2_RUN_ACTIVITIES satisfies Record<L2RunActivity, string>;

export const L2_RUN_RETENTION_MS = 30 * 86_400_000;
export const L2_RUN_STALE_MS = 3 * 60_000;

export function turnRunId(generalConversationId: Id<"chatSessions">, clientTurnId: string) {
  return `turn:${generalConversationId}:${clientTurnId}`;
}

export function checkInRunId(learningProfileId: Id<"learningProfiles">, localDate: string) {
  return `check_in:${learningProfileId}:${localDate}`;
}

async function runByRunId(ctx: Pick<QueryCtx, "db">, runId: string) {
  return await ctx.db.query("l2Runs").withIndex("by_runId", (q) => q.eq("runId", runId)).unique();
}

export async function startRun(ctx: MutationCtx, input: {
  learningProfileId: Id<"learningProfiles">;
  runId: string;
  trigger: L2RunTrigger;
  activity: L2RunActivity;
  now: number;
}) {
  const existing = await runByRunId(ctx, input.runId);
  if (existing) {
    if (existing.status !== "running") {
      await ctx.db.patch(existing._id, { status: "running", activity: input.activity, endedAt: undefined });
    }
    return existing._id;
  }
  return await ctx.db.insert("l2Runs", {
    learningProfileId: input.learningProfileId,
    runId: input.runId,
    trigger: input.trigger,
    status: "running",
    activity: input.activity,
    operations: [],
    startedAt: input.now,
    expiresAt: input.now + L2_RUN_RETENTION_MS,
  });
}

export async function noteRunActivity(ctx: MutationCtx, runId: string, activity: L2RunActivity) {
  const run = await runByRunId(ctx, runId);
  if (run?.status === "running") await ctx.db.patch(run._id, { activity });
}

export async function recordRunOperation(ctx: MutationCtx, runId: string, name: string, now: number) {
  const run = await runByRunId(ctx, runId);
  if (!run) return;
  await ctx.db.patch(run._id, { operations: [...run.operations, { name, at: now }].slice(-20) });
}

export async function finishRun(ctx: MutationCtx, input: {
  runId: string;
  status: "done" | "failed";
  facts?: L2RunFacts;
  decision?: L2RunDecision;
  feature?: string;
  traceId?: string;
  now: number;
}) {
  const run = await runByRunId(ctx, input.runId);
  if (!run) return;
  await ctx.db.patch(run._id, {
    status: input.status,
    facts: input.facts ?? run.facts,
    decision: input.decision ?? run.decision,
    feature: input.feature ?? run.feature,
    traceId: input.traceId ?? run.traceId,
    endedAt: input.now,
  });
}

export async function currentWork(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  const running = await ctx.db.query("l2Runs")
    .withIndex("by_learningProfileId_and_status_and_startedAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("status", "running"))
    .order("desc")
    .first();
  return running ? {
    activity: running.activity,
    line: runActivityLine(running.activity),
    since: running.startedAt,
    clientTurnId: running.trigger.kind === "learner_message" ? running.trigger.clientTurnId : null,
  } : null;
}

export async function wipeExpiredRuns(ctx: MutationCtx, now: number, limit = 200) {
  const expired = await ctx.db.query("l2Runs").withIndex("by_expiresAt", (q) => q.lt("expiresAt", now)).take(limit);
  for (const run of expired) await ctx.db.delete(run._id);
  return expired.length;
}

export async function failStalledRuns(ctx: MutationCtx, now: number, limit = 100) {
  const stalled = await ctx.db.query("l2Runs")
    .withIndex("by_status_and_startedAt", (q) => q.eq("status", "running").lt("startedAt", now - L2_RUN_STALE_MS))
    .take(limit);
  for (const run of stalled) await ctx.db.patch(run._id, { status: "failed", endedAt: now });
  return stalled.length;
}
