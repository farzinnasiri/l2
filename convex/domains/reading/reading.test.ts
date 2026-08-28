import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");
const DATE = "2026-07-11";

function generatedInput(index: number) {
  return {
    title: `Generated ${index}`,
    topic: `Generated topic ${index}`,
    paragraphs: [{
      text: "Una frase.",
      translation: "A sentence.",
      sentences: [{ text: "Una frase.", translation: "A sentence.", index: 0 }],
      index: 0,
    }],
    generatedForDate: DATE,
  };
}

async function readingFixture(unfinishedCount: number, proficiency: 1 | 2 | 3 | 4 | 5 | 6 = 6) {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const id = await ctx.db.insert("users", {
      role: "learner",
      tokenIdentifier: `test|reading-${unfinishedCount}-${proficiency}`,
      clerkUserId: `reading-${unfinishedCount}-${proficiency}`,
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId: id,
      language: "it",
      setupStatus: "completed",
      proficiency,
      domains: ["news_events", "tech_software"],
      interests: ["formula_one", "physics", "geopolitics"],
      persona: 2,
      learningGoals: [4],
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(id, { activeLearningProfileId: learningProfileId });
    for (let index = 0; index < unfinishedCount; index++) {
      await ctx.db.insert("digestItems", {
        learningProfileId,
        title: `Existing ${index}`,
        topic: `Topic ${index}`,
        paragraphs: [{
          text: "Una frase.",
          translation: "A sentence.",
          sentences: [{ text: "Una frase.", translation: "A sentence.", index: 0 }],
          index: 0,
        }],
        wordCount: 2,
        estimatedReadTime: 60,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: "2026-07-10",
        lastReadAt: null,
        completedAt: null,
        createdAt: now + index,
      });
    }
    return { userId: id, learningProfileId };
  });
  return { t, ...ids };
}

describe("daily reading delivery claims", () => {
  it("claims only the remaining backlog capacity and deduplicates the date", async () => {
    const { t, learningProfileId } = await readingFixture(3, 6);
    const first = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    expect(first.shouldGenerate).toBe(true);
    if (first.shouldGenerate) {
      expect(first.count).toBe(2);
      expect(first.profile.interests).toEqual(["formula_one", "physics", "geopolitics"]);
    }

    const second = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    expect(second).toEqual({ shouldGenerate: false, reason: "already_claimed" });
  });

  it("uses the onboarding reading count and saved Terms as generation seeds", async () => {
    const { t, learningProfileId } = await readingFixture(0, 6);
    await t.run(async (ctx) => {
      const now = Date.now();
      for (const [index, term] of ["ciao", "avere", "forse"].entries()) {
        await ctx.db.insert("terms", {
          learningProfileId,
          language: "it",
          term,
          termLower: term,
          meanings: [{ translation: term, examples: [] }],
          favorite: false,
          isArchived: false,
          status: 0,
          reviewCount: 0,
          lastReviewedAt: null,
          createdAt: now + index,
          updatedAt: now + index,
        });
      }
    });

    const claim = await t.mutation(
      internal.domains.reading.interface.prepareGeneration,
      { learningProfileId, date: DATE, requestedCount: 1 },
    );

    expect(claim.shouldGenerate).toBe(true);
    if (claim.shouldGenerate) {
      expect(claim.count).toBe(1);
      expect(claim.vocabularySeeds).toEqual(["forse", "avere", "ciao"]);
    }
  });

  it("does not create a claim when the unfinished backlog is full", async () => {
    const { t, learningProfileId } = await readingFixture(5, 3);
    const result = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    expect(result).toEqual({ shouldGenerate: false, reason: "backlog_full" });
    const logs = await t.run(async (ctx) => ctx.db.query("digestLogs").collect());
    expect(logs).toHaveLength(0);
  });

  it("lets one-time preparation create its promised Readings beyond an old backlog", async () => {
    const { t, learningProfileId } = await readingFixture(5, 3);
    const claim = await t.mutation(
      internal.domains.reading.interface.prepareGeneration,
      {
        learningProfileId,
        date: DATE,
        requestedCount: 2,
        claimKey: "learning_profile_preparation",
      },
    );
    expect(claim.shouldGenerate).toBe(true);
    if (!claim.shouldGenerate) throw new Error("Expected preparation claim");
    expect(claim.count).toBe(2);
    expect(claim.claimDate).toBe(`${DATE}:learning_profile_preparation`);

    const saved = await t.mutation(
      internal.domains.reading.interface.completeGeneration,
      {
        learningProfileId,
        date: DATE,
        claimDate: claim.claimDate,
        attemptCount: claim.attemptCount,
        allowsBacklogOverflow: claim.allowsBacklogOverflow,
        items: [generatedInput(1), generatedInput(2)],
      },
    );
    expect(saved).toHaveLength(2);

    const completedClaim = await t.mutation(
      internal.domains.reading.interface.prepareGeneration,
      {
        learningProfileId,
        date: DATE,
        requestedCount: 2,
        claimKey: "learning_profile_preparation",
      },
    );
    expect(completedClaim).toEqual({
      shouldGenerate: false,
      reason: "already_claimed",
      generatedCount: 2,
      generatedItemIds: saved.map((reading) => reading._id),
    });
  });

  it("allows a failed claim to retry up to the configured limit", async () => {
    const { t, learningProfileId } = await readingFixture(0, 1);
    const first = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    if (!first.shouldGenerate) throw new Error("Expected generation claim");
    await t.mutation(internal.domains.reading.interface.failGeneration, {
      learningProfileId,
      date: DATE,
      attemptCount: first.attemptCount,
      error: "temporary",
    });
    const retry = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    expect(retry.shouldGenerate).toBe(true);
    const logs = await t.run(async (ctx) => ctx.db.query("digestLogs").collect());
    expect(logs[0]?.attemptCount).toBe(2);
  });

  it("reclaims an interrupted running job after its lease expires", async () => {
    const { t, learningProfileId } = await readingFixture(0, 3);
    await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    await t.run(async (ctx) => {
      const log = await ctx.db.query("digestLogs").unique();
      if (log) await ctx.db.patch(log._id, { triggeredAt: 0 });
    });
    const retry = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    expect(retry.shouldGenerate).toBe(true);
  });

  it("fences a stale attempt after a lease retry", async () => {
    const { t, learningProfileId } = await readingFixture(0, 3);
    const first = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    if (!first.shouldGenerate) throw new Error("Expected first claim");
    await t.run(async (ctx) => {
      const log = await ctx.db.query("digestLogs").unique();
      if (log) await ctx.db.patch(log._id, { triggeredAt: 0 });
    });
    const second = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    if (!second.shouldGenerate) throw new Error("Expected retry claim");

    await t.mutation(internal.domains.reading.interface.failGeneration, {
      learningProfileId,
      date: DATE,
      attemptCount: first.attemptCount,
      error: "stale failure",
    });
    const log = await t.run(async (ctx) => ctx.db.query("digestLogs").unique());
    expect(log?.status).toBe("running");
    expect(log?.attemptCount).toBe(second.attemptCount);
  });

  it("rechecks backlog capacity when generated items are committed", async () => {
    const { t, learningProfileId } = await readingFixture(3, 6);
    const claim = await t.mutation(internal.domains.reading.interface.prepareGeneration, { learningProfileId, date: DATE });
    if (!claim.shouldGenerate) throw new Error("Expected generation claim");
    await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.insert("digestItems", {
        learningProfileId,
        title: "Concurrent item",
        topic: "Concurrent topic",
        paragraphs: generatedInput(9).paragraphs,
        wordCount: 2,
        estimatedReadTime: 60,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: DATE,
        lastReadAt: null,
        completedAt: null,
        createdAt: now,
      });
    });
    const saved = await t.mutation(internal.domains.reading.interface.completeGeneration, {
      learningProfileId,
      date: DATE,
      attemptCount: claim.attemptCount,
      items: [generatedInput(1), generatedInput(2)],
    });
    expect(saved).toHaveLength(1);
  });
});

describe("reading titles", () => {
  it("lets only the owner rename a reading and trims the accepted title", async () => {
    const { t, learningProfileId } = await readingFixture(1);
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
    const { t, learningProfileId } = await readingFixture(1);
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
    const { t, learningProfileId } = await readingFixture(1);
    const asUser = t.withIdentity({ tokenIdentifier: "test|reading-1-6" });

    const status = await asUser.query(api.domains.reading.interface.navigationStatus, { learningProfileId, localDate: DATE });

    expect(status).toEqual({ unreadCount: 1, hasStale: true });
  });

  it("returns an empty navigation status while a language profile is being set up", async () => {
    const { t, learningProfileId } = await readingFixture(0);
    const asUser = t.withIdentity({ tokenIdentifier: "test|reading-0-6" });
    await t.run(async (ctx) => {
      await ctx.db.patch(learningProfileId, { setupStatus: "pending_setup" });
    });

    const status = await asUser.query(api.domains.reading.interface.navigationStatus, { learningProfileId, localDate: DATE });

    expect(status).toEqual({ unreadCount: 0, hasStale: false });
  });
});
