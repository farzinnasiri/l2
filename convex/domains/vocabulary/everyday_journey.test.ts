/// <reference types="vite/client" />

import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import { installDeterministicTestClock, TEST_LOCAL_DATE } from "../../platform/testing/test_clock.fixture";
import { createEverydayJourneyFixture, insertEverydayCatalogBand } from "./everyday_journey.fixture";

installDeterministicTestClock();

describe("Everyday 1000 Journey", () => {
  it("does not enroll a learner through scoped Practice", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);

    await expect(learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId,
      sessionSize: 10,
      mode: "smart",
      scope: "everyday_1000",
      localDate: TEST_LOCAL_DATE,
      timeZone: "UTC",
    })).rejects.toThrow("Start the Everyday 1000 Journey");

    const state = await t.run(async (ctx) => ({
      journey: await ctx.db.query("everydayTermJourneys").unique(),
      terms: await ctx.db.query("terms").collect(),
    }));
    expect(state).toEqual({ journey: null, terms: [] });
  });

  it("does not expose the general library as Everyday Practice candidates", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await t.run(async (ctx) => {
      const now = Date.now();
      await ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: "ciao",
        termLower: "ciao",
        meanings: [{ translation: "hello", examples: [] }],
        favorite: false,
        isArchived: false,
        status: 0,
        reviewCount: 0,
        lastReviewedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    });

    const selected = await learner.query(api.domains.practice.interface.selectSessionTerms, {
      learningProfileId,
      sessionSize: 10,
      mode: "smart",
      scope: "everyday_1000",
    });

    expect(selected).toEqual({ terms: [], hasTerms: false });
  });

  it("adds one guaranteed Everyday Activity on top of the Mastery Engine plan", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    const before = await t.run(async (ctx) => ctx.db.query("masteryMissions").collect());

    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    const after = await t.run(async (ctx) => ctx.db.query("masteryMissions").collect());
    const everyday = after.find((activity) => activity.activityId === "everyday_1000_daily");

    expect(after).toHaveLength(before.length + 1);
    expect(everyday).toMatchObject({
      status: "pending",
      availability: "anytime",
      launch: { kind: "practice", scope: "everyday_1000", size: 10 },
    });
    await expect(learner.mutation(api.domains.learning_plan.interface.swapActivity, {
      learningProfileId,
      activityId: everyday!._id,
    })).rejects.toThrow("follows the active Journey");
  });

  it("rejects explicit Terms for the Everyday Activity without changing its state", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    const state = await t.run(async (ctx) => {
      const activity = (await ctx.db.query("masteryMissions").collect()).find(
        (candidate) => candidate.activityId === "everyday_1000_daily",
      );
      const terms = await ctx.db.query("terms").collect();
      return { activity, terms };
    });

    await expect(learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId,
      sessionSize: 10,
      mode: "smart",
      learningActivityId: state.activity!._id,
      termIds: state.terms.map((term) => term._id),
      localDate,
      timeZone: "UTC",
    })).rejects.toThrow("chooses its Journey Terms");

    const activity = await t.run(async (ctx) => ctx.db.get(state.activity!._id));
    expect(activity?.status).toBe("pending");
  });

  it("copies the first ten catalog entries and marks an existing mastered Term", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    await t.run(async (ctx) => {
      const now = Date.now();
      const catalog = await ctx.db.query("termCatalogEntries").collect();
      await ctx.db.patch(catalog[1]._id, {
        examples: [1, 2, 3].map((index) => ({
          contextPhrase: `p1-term-2 situation ${index}.`,
          contextTranslation: `Situation ${index}`,
        })),
      });
      await ctx.db.patch(catalog[2]._id, {
        meanings: [
          { translation: "one sense", grammaticalContext: "A contextual use", examples: [{ text: "First context", translation: "First meaning" }] },
          { translation: "another sense", grammaticalContext: "A different use", examples: [{ text: "Second context", translation: "Second meaning" }] },
        ],
      });
      await ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: "p1-term-1",
        termLower: "p1-term-1",
        meanings: [{ translation: "Learner meaning", examples: [] }],
        favorite: true,
        isArchived: false,
        status: 4,
        reviewCount: 9,
        lastReviewedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    });

    const journey = await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
    });
    const terms = await t.run(async (ctx) => ctx.db.query("terms").collect());

    expect(terms).toHaveLength(10);
    expect(terms.find((term) => term.term === "p1-term-2")?.meanings[0].examples).toHaveLength(3);
    expect(terms.find((term) => term.term === "p1-term-3")?.meanings.map((meaning) => meaning.translation))
      .toEqual(["one sense", "another sense"]);
    expect(journey.bands[0]).toMatchObject({ introduced: 10, mastered: 1 });
    expect(terms.find((term) => term.term === "p1-term-1")).toMatchObject({
      catalogTrack: "everyday_1000",
      catalogPriority: 1,
      catalogStep: 1,
      status: 4,
      favorite: true,
      meanings: [{ translation: "Learner meaning", examples: [] }],
    });
  });

  it("unlocks the next band at 200 of 250 Mastered, not at 199", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    await insertEverydayCatalogBand(t, 2, 20);
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
    });
    await t.run(async (ctx) => {
      const journey = await ctx.db.query("everydayTermJourneys").unique();
      if (!journey) throw new Error("Journey not found");
      await ctx.db.patch(journey._id, {
        activeStep: 25,
        priority1Introduced: 250,
        priority1Mastered: 199,
      });
    });

    await expect(learner.mutation(
      api.domains.vocabulary.everyday_journey.unlockNextPriority,
      { learningProfileId },
    )).rejects.toThrow("Master 200");

    await t.run(async (ctx) => {
      const journey = await ctx.db.query("everydayTermJourneys").unique();
      if (!journey) throw new Error("Journey not found");
      await ctx.db.patch(journey._id, { priority1Mastered: 200 });
    });
    const unlocked = await learner.mutation(
      api.domains.vocabulary.everyday_journey.unlockNextPriority,
      { learningProfileId },
    );

    expect(unlocked).toMatchObject({ activePriority: 2, activeStep: 1 });
    expect(unlocked.bands[1]).toMatchObject({ introduced: 10, mastered: 0 });

    await t.run(async ctx => {
      for (const term of await ctx.db.query("terms").collect()) {
        if (term.catalogPriority === 2) await ctx.db.patch(term._id, { reviewCount: 1 });
      }
    });
    const practice = api.domains.practice.interface;
    const session = await learner.mutation(practice.startSession, {
      learningProfileId,
      mode: "smart",
      scope: "everyday_1000",
      sessionSize: 15,
      difficulty: "gentle",
    });
    expect(session.terms).toHaveLength(10);
    expect(session.terms.every(term => term.catalogPriority === 2)).toBe(true);
    expect(await learner.query(practice.preferences, { learningProfileId })).toEqual({
      sessionSize: 15, difficulty: "gentle",
    });
    for (const term of session.terms) {
      await learner.mutation(practice.recordResult, {
        sessionId: session.sessionId!, termId: term._id, outcome: "promote", needsReview: false,
      });
    }
    const progress = await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId });
    expect(progress).toMatchObject({ activePriority: 2, activeStep: 2 });
  });

  it("credits a five-Term session immediately and advances once per day after the remaining Terms", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1, 20);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });

    const completeSession = async (sessionSize: 5 | 15) => {
      const session = await learner.mutation(api.domains.practice.interface.startSession, {
        learningProfileId,
        sessionSize,
        mode: "smart",
        scope: "everyday_1000",
        localDate,
        timeZone: "UTC",
      });
      if (!session.sessionId) throw new Error("Practice session not created");
      expect(session.terms).toHaveLength(sessionSize);
      for (const term of session.terms) {
        await learner.mutation(api.domains.practice.interface.recordResult, {
          sessionId: session.sessionId,
          termId: term._id,
          outcome: "promote",
          needsReview: false,
        });
      }
    };

    await completeSession(5);
    const partial = await learner.query(
      api.domains.vocabulary.everyday_journey.get,
      { learningProfileId, localDate },
    );
    expect(partial).toMatchObject({
      activeStep: 1,
      completedToday: true,
    });
    expect(partial?.bands[0].introduced).toBe(10);
    const credited = await t.run(async (ctx) => {
      const activities = await ctx.db.query("masteryMissions").collect();
      return activities.find((activity) => activity.activityId === "everyday_1000_daily");
    });
    expect(credited?.status).toBe("completed");

    await completeSession(5);
    const afterStep = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate,
    });
    expect(afterStep).toMatchObject({
      activeStep: 2,
      completedToday: true,
    });
    expect(afterStep?.bands[0].introduced).toBe(20);
    const everydayActivity = await t.run(async (ctx) => {
      const activities = await ctx.db.query("masteryMissions").collect();
      return activities.find((activity) => activity.activityId === "everyday_1000_daily");
    });
    expect(everydayActivity?.status).toBe("completed");

    await completeSession(15);
    const afterExtraSession = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate,
    });
    expect(afterExtraSession).toMatchObject({
      activeStep: 2,
      completedToday: true,
    });
    expect(afterExtraSession?.bands[0].introduced).toBe(20);
  });

  it("leaves review history and daily credit untouched for a skipped sentence-only session", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, { learningProfileId });
    const practice = api.domains.practice.interface;
    const session = await learner.mutation(practice.startSession, {
      learningProfileId, sessionSize: 5, mode: "smart", scope: "everyday_1000",
    });
    for (const term of session.terms) {
      const request = {
        sessionId: session.sessionId!, termId: term._id, outcome: "unassessed" as const, needsReview: false,
      };
      const recorded = await learner.mutation(practice.recordResult, request);
      expect(recorded).toMatchObject({ held: "unassessed", promoted: false });
      expect(await learner.mutation(practice.recordResult, request)).toEqual(recorded);
    }
    const terms = await t.run(ctx => ctx.db.query("terms").collect());
    expect(terms.every(term => term.reviewCount === 0 && term.lastReviewedAt === null)).toBe(true);
    const journey = await learner.query(api.domains.vocabulary.everyday_journey.get, { learningProfileId });
    expect(journey).toMatchObject({ completedToday: false, activeStep: 1 });
  });

  it("advances after all available Terms when a learner has archived one", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1, 20);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await t.run(async (ctx) => {
      const term = await ctx.db.query("terms").first();
      if (!term) throw new Error("Journey Term not found");
      await ctx.db.patch(term._id, { isArchived: true });
    });

    const session = await learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId,
      sessionSize: 10,
      mode: "smart",
      scope: "everyday_1000",
      localDate,
      timeZone: "UTC",
    });
    expect(session.terms).toHaveLength(9);
    for (const term of session.terms) {
      await learner.mutation(api.domains.practice.interface.recordResult, {
        sessionId: session.sessionId!,
        termId: term._id,
        outcome: "promote",
        needsReview: false,
      });
    }

    const journey = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate,
    });
    const activity = await t.run(async (ctx) => {
      const activities = await ctx.db.query("masteryMissions").collect();
      return activities.find((candidate) => candidate.activityId === "everyday_1000_daily");
    });
    expect(journey).toMatchObject({ activeStep: 2, completedToday: true });
    expect(journey?.bands[0].introduced).toBe(20);
    expect(activity?.status).toBe("completed");
  });

  it("marks the exact review that completes the full Journey", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });

    const { sessionId, termId } = await t.run(async (ctx) => {
      const journey = await ctx.db.query("everydayTermJourneys").unique();
      if (!journey) throw new Error("Journey not found");
      await ctx.db.patch(journey._id, {
        activePriority: 4,
        activeStep: 25,
        priority4Introduced: 250,
        priority4Mastered: 199,
      });
      const now = Date.now();
      const masteryMissionId = (await ctx.db.query("masteryMissions").collect())
        .find((activity) => activity.activityId === "everyday_1000_daily")?._id;
      if (!masteryMissionId) throw new Error("Everyday Activity not found");
      const termId = await ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: "ultimo",
        termLower: "ultimo",
        meanings: [{ translation: "last", examples: [] }],
        favorite: false,
        isArchived: false,
        status: 3,
        reviewCount: 4,
        lastReviewedAt: now - 8 * 86_400_000,
        catalogTrack: "everyday_1000",
        catalogPriority: 4,
        catalogRank: 1000,
        catalogOrder: 250,
        catalogStep: 25,
        catalogExamples: [],
        createdAt: now,
        updatedAt: now,
      });
      const sessionId = await ctx.db.insert("practiceSessions", {
        learningProfileId,
        language: "it",
        mode: "smart",
        scope: "all",
        requestedSize: 5,
        termIds: [termId],
        completedTermIds: [],
        promotedTermIds: [],
        difficultTermIds: [],
        status: "active",
        masteryMissionId,
        startedAt: now,
      });
      return { sessionId, termId };
    });

    const result = await learner.mutation(api.domains.practice.interface.recordResult, {
      sessionId,
      termId,
      outcome: "promote",
      recalled: true,
      needsReview: false,
    });
    const journey = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate: TEST_LOCAL_DATE,
    });

    expect(result).toMatchObject({
      sessionCompleted: true,
      journeyCompleted: true,
      nextLevel: 4,
    });
    expect(journey?.status).toBe("complete");
    expect(journey?.bands[3].mastered).toBe(200);
    const completion = await t.run(async (ctx) => ({
      evidence: await ctx.db.query("activityEvidence").collect(),
      activity: (await ctx.db.query("masteryMissions").collect()).find(
        (activity) => activity.activityId === "everyday_1000_daily",
      ),
    }));
    expect(completion.evidence).toHaveLength(1);
    expect(completion.evidence[0]).toMatchObject({
      sourceKind: "practice_session",
      sourceId: String(sessionId),
    });
    expect(completion.activity?.fulfillmentEvidenceId)
      .toBe(completion.evidence[0]?._id);

    const retriedResult = await learner.mutation(api.domains.practice.interface.recordResult, {
      sessionId,
      termId,
      outcome: "promote",
      needsReview: false,
    });
    expect(retriedResult.journeyCompleted).toBe(true);
  });

  it("settles Today’s Activity when a manual Term update completes the Journey", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    await insertEverydayCatalogBand(t, 1);
    const localDate = TEST_LOCAL_DATE;
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    await learner.mutation(api.domains.vocabulary.everyday_journey.activate, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });

    const termId = await t.run(async (ctx) => {
      const journey = await ctx.db.query("everydayTermJourneys").unique();
      if (!journey) throw new Error("Journey not found");
      await ctx.db.patch(journey._id, {
        activePriority: 4,
        activeStep: 25,
        priority4Introduced: 250,
        priority4Mastered: 199,
      });
      const now = Date.now();
      await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: "2999-01-01",
        timeZone: "UTC",
        status: "active",
        policyVersion: "test-future-plan",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now + 1,
        updatedAt: now + 1,
      });
      return await ctx.db.insert("terms", {
        learningProfileId,
        language: "it",
        term: "ultimo",
        termLower: "ultimo",
        meanings: [{ translation: "last", examples: [] }],
        favorite: false,
        isArchived: false,
        status: 3,
        reviewCount: 4,
        lastReviewedAt: now,
        catalogTrack: "everyday_1000",
        catalogPriority: 4,
        catalogRank: 1000,
        catalogOrder: 250,
        catalogStep: 25,
        catalogExamples: [],
        createdAt: now,
        updatedAt: now,
      });
    });

    await learner.mutation(api.domains.vocabulary.interface.update, {
      id: termId,
      status: 4,
    });

    const state = await t.run(async (ctx) => ({
      journey: await ctx.db.query("everydayTermJourneys").unique(),
      activity: (await ctx.db.query("masteryMissions").collect()).find(
        (candidate) => candidate.activityId === "everyday_1000_daily",
      ),
    }));
    expect(state.journey?.status).toBe("complete");
    expect(state.activity?.status).toBe("completed");
  });
});
