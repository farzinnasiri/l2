import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";
import { createReadingFixture, READING_TEST_DATE } from "./reading.fixture";

installDeterministicTestClock();
const DATE = READING_TEST_DATE;

describe("reading titles", () => {
  it("lets only the owner rename a reading and trims the accepted title", async () => {
    const { t, learningProfileId } = await createReadingFixture(1);
    const itemId = await t.run(async (ctx) => (await ctx.db.query("digestItems").unique())!._id);
    const asUser = t.withIdentity({ tokenIdentifier: `test|reading-1-6` });

    await asUser.mutation(api.domains.reading.interface.updateTitle, { id: itemId, title: "  My Egyptian reading  " });
    const otherUser = t.withIdentity({ tokenIdentifier: "test|someone-else" });
    await expect(otherUser.mutation(api.domains.reading.interface.updateTitle, {
      id: itemId,
      title: "Not mine",
    })).rejects.toThrow();

    const item = await t.run(async (ctx) => ctx.db.get(itemId));
    expect(item?.learningProfileId).toBe(learningProfileId);
    expect(item?.title).toBe("My Egyptian reading");
  });
});

describe("reading progress", () => {
  it("reconciles a planned reading completed outside its activity link and does not rewrite an unchanged checkpoint", async () => {
    const { t, learningProfileId } = await createReadingFixture(1);
    const itemId = await t.run(async (ctx) => (await ctx.db.query("digestItems").unique())!._id);
    const asUser = t.withIdentity({ tokenIdentifier: "test|reading-1-6" });
    const activityId = await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: DATE,
        timeZone: "UTC",
        status: "active",
        policyVersion: "learning_plan_v1",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "digest_unread",
        family: "input",
        title: "Read the assigned reading",
        detail: "Finish the selected reading",
        reasonCode: "test",
        status: "pending",
        launch: { kind: "digest", digestItemId: itemId },
        availability: "anytime",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
    });

    await asUser.mutation(api.domains.reading.interface.updateProgress, {
      id: itemId,
      progress: 100,
      currentSentenceIndex: 0,
    });
    const automaticallyCompleted = await t.run(async (ctx) => ctx.db.get(activityId));
    expect(automaticallyCompleted?.status).toBe("completed");

    await t.run(async (ctx) => ctx.db.patch(itemId, { lastReadAt: 123 }));

    await asUser.mutation(api.domains.reading.interface.updateProgress, {
      id: itemId,
      progress: 100,
      currentSentenceIndex: 0,
    });

    const { item, activity, evidence, preferences } = await t.run(async (ctx) => ({
      item: await ctx.db.get(itemId),
      activity: await ctx.db.get(activityId),
      evidence: await ctx.db.query("activityEvidence").collect(),
      preferences: await ctx.db.query("learningActivityPreferences").collect(),
    }));
    expect(item?.lastReadAt).toBe(123);
    expect(activity?.status).toBe("completed");
    expect(evidence).toHaveLength(1);
    expect(evidence[0]).toMatchObject({
      launchKind: "reading",
      sourceKind: "reading",
      planActivityId: activityId,
    });
    expect(preferences).toHaveLength(1);
    expect(preferences[0]).toMatchObject({ activityKey: "input:reading", completed: 1 });
  });

  it("returns the lightweight navigation status for an explicit local date", async () => {
    const { t, learningProfileId } = await createReadingFixture(1);
    const asUser = t.withIdentity({ tokenIdentifier: "test|reading-1-6" });

    const status = await asUser.query(api.domains.reading.interface.navigationStatus, { learningProfileId, localDate: DATE });

    expect(status).toEqual({ unreadCount: 1, hasStale: true });
  });

  it("returns an empty navigation status while a language profile is being set up", async () => {
    const { t, learningProfileId } = await createReadingFixture(0);
    const asUser = t.withIdentity({ tokenIdentifier: "test|reading-0-6" });
    await t.run(async (ctx) => {
      await ctx.db.patch(learningProfileId, { setupStatus: "pending_setup" });
    });

    const status = await asUser.query(api.domains.reading.interface.navigationStatus, { learningProfileId, localDate: DATE });

    expect(status).toEqual({ unreadCount: 0, hasStale: false });
  });
});
