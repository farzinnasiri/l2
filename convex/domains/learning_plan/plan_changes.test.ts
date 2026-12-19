/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { createTestAccount } from "../../platform/testing/account.fixture";

async function todayWithL2() {
  const account = await createTestAccount();
  const { t, learner, learningProfileId } = account;
  await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
  const { activity, generalConversationId } = await t.run(async (ctx) => {
    const now = Date.now();
    const activities = await ctx.db.query("masteryMissions").collect();
    return {
      activity: activities.find(({ family }) => family === "input")!,
      generalConversationId: await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now }),
    };
  });
  const runId = `turn:${generalConversationId}:tired`;
  const swap = (overrides: Partial<{ revision: number; activityId: Id<"masteryMissions">; operationKey: string }> = {}) =>
    t.mutation(internal.domains.learning_plan.plan_changes_interface.l2Change, {
      actor: { kind: "l2", learningProfileId, runId },
      activityId: activity._id,
      revision: activity.updatedAt,
      family: null,
      note: "You said you're tired, so something lighter.",
      operationKey: `${runId}:change_plan`,
      generalConversationId,
      ...overrides,
    });
  return { ...account, activity, swap };
}

describe("L2 plan changes", () => {
  it("swaps an unstarted activity once per operation and shows it with Undo", async () => {
    const { t, learner, learningProfileId, activity, swap } = await todayWithL2();
    const first = await swap();
    expect(first.kind).toBe("swap");
    const again = await swap();
    expect(again).toEqual(first);
    expect(first.before).toBe(activity.title);
    const rows = await t.run((ctx) => ctx.db.query("masteryMissions").collect());
    expect(rows.find(({ _id }) => _id === activity._id)).toMatchObject({ status: "replaced" });
    expect(rows.filter(({ title }) => title === first.after)).toMatchObject([{ status: "pending", slotKey: activity.slotKey, ordinal: activity.ordinal }]);
    expect(await learner.query(api.domains.learning_plan.plan_changes_interface.listToday, { learningProfileId }))
      .toMatchObject([{ id: first.changeId, before: activity.title, after: first.after, status: "applied", canUndo: true }]);
  });

  it("refuses a stale revision, a started activity and a Challenge part", async () => {
    const { t, activity, swap } = await todayWithL2();
    await expect(swap({ revision: activity.updatedAt - 1 })).rejects.toThrow("This activity changed");
    await t.run((ctx) => ctx.db.patch(activity._id, { status: "in_progress" }));
    await expect(swap()).rejects.toThrow("hasn't started");
    await t.run((ctx) => ctx.db.patch(activity._id, { status: "pending", slotKind: "fixed_commitment" }));
    await expect(swap()).rejects.toThrow("propose a change instead");
    expect(await t.run((ctx) => ctx.db.query("planChanges").collect())).toEqual([]);
  });

  it("lets the learner undo until the new activity starts", async () => {
    const { t, learner, learningProfileId, activity, swap } = await todayWithL2();
    const { changeId } = await swap();
    const undone = await learner.mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId });
    expect(undone).toMatchObject({ status: "undone", canUndo: false });
    expect(await learner.mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId })).toMatchObject({ status: "undone" });
    const rows = await t.run((ctx) => ctx.db.query("masteryMissions").collect());
    const original = rows.find(({ _id }) => _id === activity._id);
    expect(original?.status).toBe("pending");
    expect(original).not.toHaveProperty("replacedAt");
    expect(rows.filter(({ status }) => status === "replaced")).toHaveLength(1);
    expect(await learner.query(api.domains.learning_plan.plan_changes_interface.listToday, { learningProfileId }))
      .toMatchObject([{ status: "undone", canUndo: false }]);
  });

  it("keeps the change once the learner has started the new activity", async () => {
    const { t, learner, swap } = await todayWithL2();
    const change = await swap({ operationKey: "second-device" });
    await t.run(async (ctx) => {
      const row = await ctx.db.get(change.changeId);
      await ctx.db.patch(row!.after!.activityId, { status: "in_progress" });
    });
    await expect(learner.mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId: change.changeId }))
      .rejects.toThrow("already started");
  });

  it("refuses Undo from someone else", async () => {
    const { t, swap } = await todayWithL2();
    const { changeId } = await swap();
    await expect(t.withIdentity({ subject: "stranger", tokenIdentifier: "test|stranger" })
      .mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId })).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.get(changeId))).toMatchObject({ status: "applied" });
  });
});
