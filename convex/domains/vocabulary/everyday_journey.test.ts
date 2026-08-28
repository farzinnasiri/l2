/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { defaultCoachSchedule } from "../../../src/domains/coach-access/policy";
import { api } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

async function fixture() {
  const t = convexTest(schema, modules);
  const learner = t.withIdentity({
    tokenIdentifier: "test|everyday-journey",
    subject: "test|everyday-journey",
    email: "journey@example.com",
  });
  const created = await learner.mutation(api.domains.learning_profile.interface.create, {
    learningLanguage: "it",
  });
  await learner.mutation(api.domains.learning_profile.interface.completeSetup, {
    learningProfileId: created!.learningProfileId,
    proficiencyLevel: 2,
    interestAreas: [],
    interests: [],
    coachStyle: 1,
    learningGoals: [1],
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    coachSchedule: defaultCoachSchedule("flow", false),
  });
  return { t, learner, learningProfileId: created!.learningProfileId };
}

async function insertCatalogBand(
  t: ReturnType<typeof convexTest>,
  priority: 1 | 2 | 3 | 4,
  count = 10,
) {
  await t.run(async (ctx) => {
    for (let priorityOrder = 1; priorityOrder <= count; priorityOrder += 1) {
      const rank = (priority - 1) * 250 + priorityOrder;
      const term = `p${priority}-term-${priorityOrder}`;
      await ctx.db.insert("termCatalogEntries", {
        language: "it",
        rank,
        priority,
        priorityOrder,
        term,
        termLower: term,
        meaning: `Meaning ${rank}`,
        examples: [{
          contextPhrase: `${term} in context.`,
          contextTranslation: `Meaning ${rank} in context.`,
        }],
      });
    }
  });
}

describe("Everyday 1000 Journey", () => {
  it("does not enroll a learner through scoped Practice", async () => {
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);

    await expect(learner.mutation(api.domains.practice.interface.startSession, {
      learningProfileId,
      sessionSize: 10,
      mode: "smart",
      scope: "everyday_1000",
      localDate: new Date().toISOString().slice(0, 10),
      timeZone: "UTC",
    })).rejects.toThrow("Start the Everyday 1000 Journey");

    const state = await t.run(async (ctx) => ({
      journey: await ctx.db.query("everydayTermJourneys").unique(),
      terms: await ctx.db.query("terms").collect(),
    }));
    expect(state).toEqual({ journey: null, terms: [] });
  });

  it("does not expose the general library as Everyday Practice candidates", async () => {
    const { t, learner, learningProfileId } = await fixture();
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
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    const localDate = new Date().toISOString().slice(0, 10);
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
      title: "Everyday 1000 · 10 Terms",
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
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    const localDate = new Date().toISOString().slice(0, 10);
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
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    await t.run(async (ctx) => {
      const now = Date.now();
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
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    await insertCatalogBand(t, 2);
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
  });

  it("advances one ten-Term step after a completed scoped session, at most once per local day", async () => {
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1, 20);
    const localDate = new Date().toISOString().slice(0, 10);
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

    const completeSession = async (sessionSize: 5 | 10 = 10) => {
      const session = await learner.mutation(api.domains.practice.interface.startSession, {
        learningProfileId,
        sessionSize,
        mode: "smart",
        scope: "everyday_1000",
        localDate,
        timeZone: "UTC",
      });
      if (!session.sessionId) throw new Error("Practice session not created");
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
    const afterOptionalSession = await learner.query(
      api.domains.vocabulary.everyday_journey.get,
      { learningProfileId, localDate },
    );
    expect(afterOptionalSession).toMatchObject({
      activeStep: 1,
      completedToday: false,
    });
    expect(afterOptionalSession?.bands[0].introduced).toBe(10);
    const pendingActivity = await t.run(async (ctx) => {
      const activities = await ctx.db.query("masteryMissions").collect();
      return activities.find((activity) => activity.activityId === "everyday_1000_daily");
    });
    expect(pendingActivity?.status).toBe("pending");

    await completeSession();
    const afterFirstSession = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate,
    });
    expect(afterFirstSession).toMatchObject({
      activeStep: 2,
      completedToday: true,
    });
    expect(afterFirstSession?.bands[0].introduced).toBe(20);
    const everydayActivity = await t.run(async (ctx) => {
      const activities = await ctx.db.query("masteryMissions").collect();
      return activities.find((activity) => activity.activityId === "everyday_1000_daily");
    });
    expect(everydayActivity?.status).toBe("completed");

    await completeSession();
    const afterSecondSession = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate,
    });
    expect(afterSecondSession).toMatchObject({
      activeStep: 2,
      completedToday: true,
    });
    expect(afterSecondSession?.bands[0].introduced).toBe(20);
  });

  it("does not advance or complete Today’s Activity with fewer than ten Journey Terms", async () => {
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1, 20);
    const localDate = new Date().toISOString().slice(0, 10);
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
    expect(journey).toMatchObject({ activeStep: 1, completedToday: false });
    expect(journey?.bands[0].introduced).toBe(10);
    expect(activity?.status).toBe("pending");
  });

  it("marks the exact review that completes the full Journey", async () => {
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    const localDate = new Date().toISOString().slice(0, 10);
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
      needsReview: false,
    });
    const journey = await learner.query(api.domains.vocabulary.everyday_journey.get, {
      learningProfileId,
      localDate: new Date().toISOString().slice(0, 10),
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
    const { t, learner, learningProfileId } = await fixture();
    await insertCatalogBand(t, 1);
    const localDate = new Date().toISOString().slice(0, 10);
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
