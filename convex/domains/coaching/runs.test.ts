/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import schema from "../../schema";
import { currentWork, failStalledRuns, finishRun, L2_RUN_RETENTION_MS, L2_RUN_STALE_MS, startRun, turnRunId, wipeExpiredRuns } from "./runs";

const modules = import.meta.glob("/convex/**/*.*s");
const now = Date.parse("2026-12-08T12:00:00Z");

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", { tokenIdentifier: "test|runs", clerkUserId: "runs", role: "learner", createdAt: now, updatedAt: now });
    const learningProfileId = await ctx.db.insert("learningProfiles", { userId, language: "it", setupStatus: "completed", createdAt: now, updatedAt: now });
    const generalConversationId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    return { learningProfileId, generalConversationId };
  });
  return { t, ...ids };
}

it("keeps one run per turn, shows what L2 is doing while it runs, and nothing once it is done", async () => {
  const { t, learningProfileId, generalConversationId } = await fixture();
  const runId = turnRunId(generalConversationId, "turn-1");
  const trigger = { kind: "learner_message" as const, generalConversationId, clientTurnId: "turn-1" };
  await t.run(async (ctx) => {
    await startRun(ctx, { learningProfileId, runId, trigger, activity: "replying", now });
    await startRun(ctx, { learningProfileId, runId, trigger, activity: "replying", now: now + 5 });
    expect(await ctx.db.query("l2Runs").collect()).toHaveLength(1);
    expect(await currentWork(ctx, learningProfileId)).toEqual({ activity: "replying", line: "L2 is thinking", since: now, clientTurnId: "turn-1" });
    await finishRun(ctx, { runId, status: "done", decision: { move: "reply", bubbles: 1 }, now: now + 900 });
    expect(await currentWork(ctx, learningProfileId)).toBeNull();
    expect(await ctx.db.query("l2Runs").unique()).toMatchObject({ status: "done", decision: { move: "reply" }, endedAt: now + 900 });
  });
});

it("fails a run that stalled and wipes runs past their retention", async () => {
  const { t, learningProfileId, generalConversationId } = await fixture();
  await t.run(async (ctx) => {
    await startRun(ctx, {
      learningProfileId, runId: turnRunId(generalConversationId, "lost"), activity: "replying", now,
      trigger: { kind: "learner_message", generalConversationId, clientTurnId: "lost" },
    });
    expect(await failStalledRuns(ctx, now + L2_RUN_STALE_MS - 1)).toBe(0);
    expect(await failStalledRuns(ctx, now + L2_RUN_STALE_MS + 1)).toBe(1);
    expect(await currentWork(ctx, learningProfileId)).toBeNull();
    expect(await wipeExpiredRuns(ctx, now + L2_RUN_RETENTION_MS + 1)).toBe(1);
    expect(await ctx.db.query("l2Runs").collect()).toHaveLength(0);
  });
});
