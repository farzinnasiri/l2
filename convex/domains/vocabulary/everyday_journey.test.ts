import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import { createTestAccount, type TestConvex } from "../../platform/testing/account.fixture";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

installDeterministicTestClock();

async function insertEverydayCatalogBand(t: TestConvex, priority: 1 | 2 | 3 | 4, count = 10) {
  await t.run(async (ctx) => {
    for (let priorityOrder = 1; priorityOrder <= count; priorityOrder += 1) {
      const rank = (priority - 1) * 250 + priorityOrder;
      const term = `p${priority}-term-${priorityOrder}`;
      await ctx.db.insert("termCatalogEntries", {
        language: "it", rank, priority, priorityOrder, term, termLower: term, meaning: `Meaning ${rank}`,
        examples: [{ contextPhrase: `${term} in context.`, contextTranslation: `Meaning ${rank} in context.` }],
      });
    }
  });
}

async function setupJourney(band1Count = 10) {
  const acc = await createTestAccount({
    subject: "everyday-journey", email: "journey@example.com", proficiency: 2, seedEntitlement: false,
    profilePatch: { desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] }, persona: 1 },
  });
  await insertEverydayCatalogBand(acc.t, 1, band1Count);
  return acc;
}

describe("Everyday 1000 Journey", () => {
  it("isolates general library terms, prevents implicit enrollment, copies catalog entries, and protects the daily activity", async () => {
    const { t, learner, learningProfileId } = await setupJourney();
    await t.run(async (ctx) => {
      const now = Date.now();
      const catalog = await ctx.db.query("termCatalogEntries").collect();
      await ctx.db.patch(catalog[1]._id, {
        examples: [1, 2, 3].map((i) => ({ contextPhrase: `p1-term-2 situation ${i}.`, contextTranslation: `Situation ${i}` })),
      });
      await ctx.db.patch(catalog[2]._id, {
        meanings: [
          { translation: "one sense", grammaticalContext: "A contextual use", examples: [{ text: "First", translation: "First" }] },
          { translation: "another sense", grammaticalContext: "A different use", examples: [{ text: "Second", translation: "Second" }] },
        ],
      });
      await ctx.db.insert("terms", {
        learningProfileId, language: "it", term: "ciao", termLower: "ciao",
        meanings: [{ translation: "hello", examples: [] }], favorite: false, isArchived: false,
        status: 0, reviewCount: 0, lastReviewedAt: null, createdAt: now, updatedAt: now,
      });
      await ctx.db.insert("terms", {
        learningProfileId, language: "it", term: "p1-term-1", termLower: "p1-term-1",
        meanings: [{ translation: "Learner meaning", examples: [] }], favorite: true, isArchived: false,
        status: 4, reviewCount: 9, lastReviewedAt: now, createdAt: now, updatedAt: now,
      });
    });

    expect(await learner.query(api.domains.practice.interface.selectSessionTerms, {
      learningProfileId, sessionSize: 10, mode: "smart", scope: "everyday_1000",
    })).toEqual({ terms: [], hasTerms: false });
    await expect(learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId, sessionSize: 10, mode: "smart", scope: "everyday_1000",
    })).rejects.toThrow("Start the Everyday 1000 Journey");
    expect(await t.run((ctx) => ctx.db.query("everydayTermJourneys").unique())).toBeNull();

    await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
    const beforeCount = (await t.run((ctx) => ctx.db.query("masteryMissions").collect())).length;
    const journey = await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });

    const { terms, activities } = await t.run(async (ctx) => ({
      terms: await ctx.db.query("terms").collect(),
      activities: await ctx.db.query("masteryMissions").collect(),
    }));
    expect(terms).toHaveLength(11);
    expect(terms.find((x) => x.term === "p1-term-2")?.meanings[0].examples).toHaveLength(3);
    expect(terms.find((x) => x.term === "p1-term-3")?.meanings.map((m: { translation: string }) => m.translation)).toEqual(["one sense", "another sense"]);
    expect(journey.bands[0]).toMatchObject({ introduced: 10, mastered: 1 });
    expect(terms.find((x) => x.term === "p1-term-1")).toMatchObject({
      catalogTrack: "everyday_1000", catalogPriority: 1, catalogStep: 1, status: 4, favorite: true,
      meanings: [{ translation: "Learner meaning", examples: [] }],
    });

    const everyday = activities.find((a) => a.activityId === "everyday_1000_daily")!;
    expect(activities).toHaveLength(beforeCount + 1);
    expect(everyday).toMatchObject({ status: "pending", availability: "anytime", launch: { kind: "practice", scope: "everyday_1000", size: 10 } });
    await expect(learner.mutation(api.domains.learning_plan.interface.swapActivity, { learningProfileId, activityId: everyday._id }))
      .rejects.toThrow("follows the active Journey");
    await expect(learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId, sessionSize: 10, mode: "smart", learningActivityId: everyday._id,
      termIds: terms.map((x) => x._id),
    })).rejects.toThrow("chooses its Journey Terms");
    expect((await t.run((ctx) => ctx.db.get(everyday._id)))?.status).toBe("pending");
  });

  it("unlocks the next band at 200 of 250 mastered and practices that band with saved preferences", async () => {
    const { t, learner, learningProfileId } = await setupJourney();
    await insertEverydayCatalogBand(t, 2, 20);
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });
    await t.run(async (ctx) => {
      const journey = (await ctx.db.query("everydayTermJourneys").unique())!;
      await ctx.db.patch(journey._id, { activeStep: 25, priority1Introduced: 250, priority1Mastered: 199 });
    });
    await expect(learner.mutation(api.domains.vocabulary.everyday_journey.unlockNextPriority, { learningProfileId })).rejects.toThrow("Master 200");

    await t.run(async (ctx) => {
      const journey = (await ctx.db.query("everydayTermJourneys").unique())!;
      await ctx.db.patch(journey._id, { priority1Mastered: 200 });
    });
    const unlocked = await learner.mutation(api.domains.vocabulary.everyday_journey.unlockNextPriority, { learningProfileId });
    expect(unlocked).toMatchObject({ activePriority: 2, activeStep: 1 });
    expect(unlocked.bands[1]).toMatchObject({ introduced: 10, mastered: 0 });

    await t.run(async (ctx) => {
      for (const term of await ctx.db.query("terms").collect()) {
        if (term.catalogPriority === 2) await ctx.db.patch(term._id, { reviewCount: 1 });
      }
    });
    const practice = api.domains.practice.interface;
    const session = await learner.mutation(practice.startSession, {
      learningProfileId, mode: "smart", scope: "everyday_1000", sessionSize: 15, difficulty: "gentle",
    });
    expect(session.terms).toHaveLength(10);
    expect(session.terms.every((term) => term.catalogPriority === 2)).toBe(true);
    expect(await learner.query(practice.preferences, { learningProfileId })).toEqual({ sessionSize: 15, difficulty: "gentle" });
    for (const term of session.terms) {
      await learner.mutation(practice.recordResult, { sessionId: session.sessionId!, termId: term._id, outcome: "promote", needsReview: false });
    }
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId })).toMatchObject({ activePriority: 2, activeStep: 2 });
  });

  it("ignores unassessed sessions, credits 5-term practice immediately, and advances once per day", async () => {
    const { t, learner, learningProfileId } = await setupJourney(20);
    const practice = api.domains.practice.interface;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });

    const skipped = await learner.mutation(practice.startSession, { learningProfileId, sessionSize: 5, mode: "smart", scope: "everyday_1000" });
    for (const term of skipped.terms) {
      const req = { sessionId: skipped.sessionId!, termId: term._id, outcome: "unassessed" as const, needsReview: false };
      const rec = await learner.mutation(practice.recordResult, req);
      expect(rec).toMatchObject({ held: "unassessed", promoted: false });
      expect(await learner.mutation(practice.recordResult, req)).toEqual(rec);
    }
    expect((await t.run((ctx) => ctx.db.query("terms").collect())).every((x) => x.reviewCount === 0 && x.lastReviewedAt === null)).toBe(true);
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId }))
      .toMatchObject({ completedToday: false, activeStep: 1 });

    const completeSession = async (sessionSize: 5 | 15) => {
      const s = await learner.mutation(practice.startSession, {
        learningProfileId, sessionSize, mode: "smart", scope: "everyday_1000",
      });
      expect(s.terms).toHaveLength(sessionSize);
      for (const term of s.terms) {
        await learner.mutation(practice.recordResult, { sessionId: s.sessionId!, termId: term._id, outcome: "promote", needsReview: false });
      }
    };

    await completeSession(5);
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId }))
      .toMatchObject({ activeStep: 1, completedToday: true, bands: [expect.objectContaining({ introduced: 10 }), expect.anything(), expect.anything(), expect.anything()] });
    expect((await t.run((ctx) => ctx.db.query("masteryMissions").collect())).find((a) => a.activityId === "everyday_1000_daily")?.status).toBe("completed");

    await completeSession(5);
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId }))
      .toMatchObject({ activeStep: 2, completedToday: true, bands: [expect.objectContaining({ introduced: 20 }), expect.anything(), expect.anything(), expect.anything()] });

    await completeSession(15);
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId }))
      .toMatchObject({ activeStep: 2, completedToday: true, bands: [expect.objectContaining({ introduced: 20 }), expect.anything(), expect.anything(), expect.anything()] });
  });

  it("advances after all available terms when a learner archives one", async () => {
    const { t, learner, learningProfileId } = await setupJourney(20);
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });
    await t.run(async (ctx) => ctx.db.patch((await ctx.db.query("terms").first())!._id, { isArchived: true }));

    const session = await learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId, sessionSize: 10, mode: "smart", scope: "everyday_1000",
    });
    expect(session.terms).toHaveLength(9);
    for (const term of session.terms) {
      await learner.mutation(api.domains.practice.interface.recordResult, {
        sessionId: session.sessionId!, termId: term._id, outcome: "promote", needsReview: false,
      });
    }
    expect(await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId }))
      .toMatchObject({ activeStep: 2, completedToday: true, bands: [expect.objectContaining({ introduced: 20 }), expect.anything(), expect.anything(), expect.anything()] });
    expect((await t.run((ctx) => ctx.db.query("masteryMissions").collect())).find((a) => a.activityId === "everyday_1000_daily")?.status).toBe("completed");
  });

  it("settles Journey completion and Today's Activity via either the final review or a manual Term update", async () => {
    const seedFinalTerm = async (withFuturePlan: boolean) => {
      const acc = await setupJourney();
      await acc.learner.mutation(api.domains.learning_plan.interface.ensureToday, { learningProfileId: acc.learningProfileId });
      await acc.learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId: acc.learningProfileId });
      const ids = await acc.t.run(async (ctx) => {
        const now = Date.now();
        await ctx.db.patch((await ctx.db.query("everydayTermJourneys").unique())!._id, {
          activePriority: 4, activeStep: 25, priority4Introduced: 250, priority4Mastered: 199,
        });
        if (withFuturePlan) {
          await ctx.db.insert("masteryPlans", {
            learningProfileId: acc.learningProfileId, language: "it", localDate: "2999-01-01", timeZone: "UTC",
            status: "active", policyVersion: "test-future-plan", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now + 1, updatedAt: now + 1,
          });
        }
        const masteryMissionId = (await ctx.db.query("masteryMissions").collect()).find((a) => a.activityId === "everyday_1000_daily")!._id;
        const termId = await ctx.db.insert("terms", {
          learningProfileId: acc.learningProfileId, language: "it", term: "ultimo", termLower: "ultimo",
          meanings: [{ translation: "last", examples: [] }], favorite: false, isArchived: false, status: 3, reviewCount: 4,
          lastReviewedAt: now - 8 * 86_400_000, catalogTrack: "everyday_1000", catalogPriority: 4, catalogRank: 1000,
          catalogOrder: 250, catalogStep: 25, catalogExamples: [], createdAt: now, updatedAt: now,
        });
        const sessionId = await ctx.db.insert("practiceSessions", {
          learningProfileId: acc.learningProfileId, language: "it", mode: "smart", scope: "all", requestedSize: 5,
          termIds: [termId], completedTermIds: [], promotedTermIds: [], difficultTermIds: [], status: "active", masteryMissionId, startedAt: now,
        });
        return { termId, sessionId };
      });
      return { ...acc, ...ids };
    };

    const byReview = await seedFinalTerm(false);
    const result = await byReview.learner.mutation(api.domains.practice.interface.recordResult, {
      sessionId: byReview.sessionId, termId: byReview.termId, outcome: "promote", recalled: true, needsReview: false,
    });
    expect(result).toMatchObject({ sessionCompleted: true, journeyCompleted: true, nextLevel: 4 });
    expect(await byReview.learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId: byReview.learningProfileId }))
      .toMatchObject({ status: "complete", bands: [expect.anything(), expect.anything(), expect.anything(), expect.objectContaining({ mastered: 200 })] });
    const completion = await byReview.t.run(async (ctx) => ({
      evidence: await ctx.db.query("activityEvidence").collect(),
      activity: (await ctx.db.query("masteryMissions").collect()).find((a) => a.activityId === "everyday_1000_daily"),
    }));
    expect(completion.evidence).toMatchObject([{ sourceKind: "practice_session", sourceId: String(byReview.sessionId) }]);
    expect(completion.activity?.fulfillmentEvidenceId).toBe(completion.evidence[0]?._id);
    expect((await byReview.learner.mutation(api.domains.practice.interface.recordResult, {
      sessionId: byReview.sessionId, termId: byReview.termId, outcome: "promote", needsReview: false,
    })).journeyCompleted).toBe(true);

    const byUpdate = await seedFinalTerm(true);
    await byUpdate.learner.mutation(api.domains.vocabulary.interface.update, { id: byUpdate.termId, status: 4 });
    expect(await byUpdate.t.run((ctx) => ctx.db.query("everydayTermJourneys").unique())).toMatchObject({ status: "complete" });
    expect((await byUpdate.t.run((ctx) => ctx.db.query("masteryMissions").collect())).find((a) => a.activityId === "everyday_1000_daily")?.status)
      .toBe("completed");
  });
});
