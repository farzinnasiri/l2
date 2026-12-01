/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FEATURES } from "../../../src/constants/features";
import { defaultCoachSchedule } from "../../../src/domains/coach-access/policy";
import { localDateAt } from "../../platform/time/local_calendar";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");
const mutableFeatures = FEATURES as { DAILY_DELIVERY_ENABLED: boolean; CALENDAR_GATED_ACCESS_ENABLED: boolean };
const defaultDaily = FEATURES.DAILY_DELIVERY_ENABLED;
const defaultCalendar = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
beforeEach(() => {
  mutableFeatures.DAILY_DELIVERY_ENABLED = true;
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true;
});
afterEach(() => {
  mutableFeatures.DAILY_DELIVERY_ENABLED = defaultDaily;
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = defaultCalendar;
});

function preparedTerms(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    term: `Term ${index}`,
    meaning: `Meaning ${index}`,
    grammaticalContext: "common expression",
    contextPhrase: `Term ${index} in context.`,
    contextTranslation: `Meaning ${index} in context.`,
  }));
}

function asLearner(tokenIdentifier = "test|learning-profile") {
  const t = convexTest(schema, modules);
  return {
    t,
    asUser: t.withIdentity({
      tokenIdentifier,
      subject: tokenIdentifier,
      email: "learner@example.com",
    }),
  };
}

async function completedProfile() {
  const fixture = asLearner();
  const created = await fixture.asUser.mutation(api.domains.learning_profile.interface.create, {
    learningLanguage: "it",
  });
  await fixture.asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
    learningProfileId: created!.learningProfileId,
    proficiencyLevel: 5,
    interestAreas: ["news_events", "science"],
    interests: [],
    coachStyle: 2,
    desiredLanguageSelf: { contexts: ["culture"], qualities: ["precise"] },
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
    coachSchedule: defaultCoachSchedule("flow", false),
  });
  return { ...fixture, learningProfileId: created!.learningProfileId };
}

describe("learning profile", () => {
  it("lets the owner retry exhausted preparation without repeating saved terms or accepting stale attempts", async () => {
    const { t, asUser, learningProfileId } = await completedProfile();
    await asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId });
    const first = await t.mutation(internal.domains.learning_profile.preparation_interface.claim, { learningProfileId });
    if (!first.shouldRun) throw new Error("Expected initial preparation claim");
    await t.mutation(internal.domains.learning_profile.preparation_interface.completeTerms, {
      learningProfileId, attemptCount: first.attemptCount, terms: preparedTerms(first.requestedTermCount),
    });
    await t.run(async (ctx) => {
      const preparation = await ctx.db.query("learningProfilePreparations").unique();
      await ctx.db.patch(preparation!._id, { status: "failed", attemptCount: 3, error: "Temporary failure" });
    });
    await expect(asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId })).resolves.toBe(false);
    await expect(t.withIdentity({ tokenIdentifier: "test|someone-else" }).mutation(
      api.domains.learning_profile.preparation_interface.ensure, { learningProfileId, retry: true },
    )).rejects.toThrow();
    await expect(asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId, retry: true })).resolves.toBe(true);
    await expect(asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId, retry: true })).resolves.toBe(false);
    const retry = await t.mutation(internal.domains.learning_profile.preparation_interface.claim, { learningProfileId });
    expect(retry).toMatchObject({ shouldRun: true, attemptCount: 4, termsPrepared: true });
    if (!retry.shouldRun) throw new Error("Expected manual retry claim");
    await expect(t.mutation(internal.domains.learning_profile.preparation_interface.fail, {
      learningProfileId, attemptCount: 3, error: "Stale failure",
    })).resolves.toBe(false);
    await t.mutation(internal.domains.learning_profile.preparation_interface.completeTerms, {
      learningProfileId, attemptCount: retry.attemptCount, terms: [],
    });
    const state = await t.run(async (ctx) => ({
      preparation: await ctx.db.query("learningProfilePreparations").unique(),
      terms: await ctx.db.query("terms").collect(),
    }));
    expect(state.preparation).toMatchObject({ status: "preparing_readings", attemptCount: 4, attemptLimit: 6 });
    expect(state.terms).toHaveLength(first.requestedTermCount);
  });

  it("distinguishes an unset proficiency from starting at zero through setup and editing", async () => {
    const { asUser } = asLearner("test|starting-zero");
    const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
    expect(created?.proficiencyLevel).toBe(-1);
    await asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
      learningProfileId: created!.learningProfileId, proficiencyLevel: 0,
      interestAreas: [], interests: [], coachStyle: 1,
      desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
      trainingRhythm: "flow", exposureChannels: ["l2_only"],
      coachSchedule: defaultCoachSchedule("flow", false),
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId: created!.learningProfileId })).resolves.toMatchObject({ setupStatus: "completed", proficiencyLevel: 0 });
    const now = Date.now();
    await expect(asUser.query(api.domains.coaching.chat_home_interface.get, {
      learningProfileId: created!.learningProfileId,
      timezoneOffsetMinutes: 0,
      timeZone: "UTC",
      localDate: localDateAt(now, "UTC"),
      now,
    })).resolves.toMatchObject({ learningPlan: {
      level: { currentLevel: 0, nextLevel: 1 },
      languageBattery: expect.any(Number),
    } });
    await asUser.mutation(api.domains.learning_profile.interface.update, { learningProfileId: created!.learningProfileId, proficiencyLevel: 1 });
    await asUser.mutation(api.domains.learning_profile.interface.update, { learningProfileId: created!.learningProfileId, proficiencyLevel: 0 });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId: created!.learningProfileId })).resolves.toMatchObject({ proficiencyLevel: 0 });
  });

  it("moves a new language profile through its setup lifecycle", async () => {
    const { t, asUser } = asLearner("test|setup");
    const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
    expect(created).toMatchObject({
      setupStatus: "pending_setup",
      commitmentCompleted: false,
    });

    await asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
      learningProfileId: created!.learningProfileId,
      proficiencyLevel: 2,
      interestAreas: [],
      interests: [],
      coachStyle: 1,
      desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      coachSchedule: defaultCoachSchedule("flow", false),
    });

    await expect(asUser.query(api.domains.learning_profile.interface.get, {
      learningProfileId: created!.learningProfileId,
    })).resolves.toMatchObject({
      setupStatus: "completed",
      commitmentCompleted: true,
      languageArchetype: null,
    });
    const preparation = await t.run(async (ctx) =>
      ctx.db.query("learningProfilePreparations").unique(),
    );
    expect(preparation).toMatchObject({
      learningProfileId: created!.learningProfileId,
      status: "selected",
      requestedTermCount: 40,
      requestedReadingCount: 2,
      generatedTermCount: 0,
      attemptCount: 0,
    });
    await expect(t.mutation(
      internal.domains.learning_profile.preparation_interface.claim,
      { learningProfileId: created!.learningProfileId },
    )).resolves.toEqual({
      shouldRun: false,
      reason: "not_started",
    });
  });

  it("fences Learning Profile Preparation stages to their required order", async () => {
    const { t, asUser } = asLearner("test|preparation-order");
    const created = await asUser.mutation(
      api.domains.learning_profile.interface.create,
      { learningLanguage: "it" },
    );
    await asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
      learningProfileId: created!.learningProfileId,
      proficiencyLevel: 2,
      interestAreas: [],
      interests: [],
      coachStyle: 1,
      desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      coachSchedule: defaultCoachSchedule("flow", false),
    });
    await asUser.mutation(
      api.domains.learning_profile.preparation_interface.ensure,
      { learningProfileId: created!.learningProfileId },
    );
    const claim = await t.mutation(
      internal.domains.learning_profile.preparation_interface.claim,
      { learningProfileId: created!.learningProfileId },
    );
    expect(claim).toMatchObject({
      shouldRun: true,
      requestedTermCount: 40,
      requestedReadingCount: 2,
      attemptCount: 1,
    });
    if (!claim.shouldRun) throw new Error("Expected preparation claim");

    const skipped = await t.mutation(
      internal.domains.learning_profile.preparation_interface.completeReadings,
      {
        learningProfileId: created!.learningProfileId,
        attemptCount: claim.attemptCount,
        readingIds: [],
      },
    );
    expect(skipped).toBe(false);
    const termsDone = await t.mutation(
      internal.domains.learning_profile.preparation_interface.completeTerms,
      {
        learningProfileId: created!.learningProfileId,
        attemptCount: claim.attemptCount,
        terms: preparedTerms(40),
      },
    );
    expect(termsDone).toBe(40);
    const storedTerms = await t.run(async (ctx) => ctx.db.query("terms").collect());
    expect(storedTerms).toHaveLength(40);
    expect(storedTerms[0]).toMatchObject({
      term: "Term 0",
      termLower: "term 0",
      meanings: [{
        translation: "Meaning 0",
        grammaticalContext: "common expression",
        examples: [{
          text: "Term 0 in context.",
          translation: "Meaning 0 in context.",
        }],
      }],
      status: 0,
    });

    const [readingId, secondReadingId] = await t.run(async (ctx) => {
      const now = Date.now();
      const first = await ctx.db.insert("digestItems", {
        learningProfileId: created!.learningProfileId,
        title: "The exact prepared Reading",
        topic: "introductions",
        paragraphs: [],
        wordCount: 0,
        estimatedReadTime: 0,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: "2026-07-25",
        lastReadAt: null,
        completedAt: null,
        createdAt: now,
      });
      const second = await ctx.db.insert("digestItems", {
        learningProfileId: created!.learningProfileId,
        title: "The second prepared Reading",
        topic: "daily life",
        paragraphs: [],
        wordCount: 0,
        estimatedReadTime: 0,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: "2026-07-25",
        lastReadAt: null,
        completedAt: null,
        createdAt: now + 1,
      });
      return [first, second] as const;
    });
    await expect(t.mutation(
      internal.domains.learning_profile.preparation_interface.completeReadings,
      {
        learningProfileId: created!.learningProfileId,
        attemptCount: claim.attemptCount,
        readingIds: [readingId, readingId],
      },
    )).resolves.toBe(false);
    await expect(t.mutation(
      internal.domains.learning_profile.preparation_interface.completeReadings,
      {
        learningProfileId: created!.learningProfileId,
        attemptCount: claim.attemptCount,
        readingIds: [readingId, secondReadingId],
      },
    )).resolves.toBe(true);
    await expect(asUser.query(
      api.domains.learning_profile.preparation_interface.get,
      { learningProfileId: created!.learningProfileId },
    )).resolves.toMatchObject({
      status: "preparing_plan",
      readings: [
        { id: readingId, title: "The exact prepared Reading" },
        { id: secondReadingId, title: "The second prepared Reading" },
      ],
    });

    await t.run(async (ctx) => {
      const preparation = await ctx.db
        .query("learningProfilePreparations")
        .unique();
      if (preparation) {
        await ctx.db.patch(preparation._id, {
          status: "ready",
          generatedTermCount: 40,
          generatedReadingCount: 0,
        });
      }
    });
    await asUser.mutation(
      api.domains.learning_profile.preparation_interface.ensure,
      { learningProfileId: created!.learningProfileId },
    );
    const repaired = await t.run(async (ctx) =>
      ctx.db.query("learningProfilePreparations").unique(),
    );
    expect(repaired?.status).toBe("pending");
  });

  it("keeps the welcome required until the learner completes it", async () => {
    const { t, asUser, learningProfileId } = await completedProfile();
    await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: localDateAt(now, "UTC"),
        timeZone: "UTC",
        status: "active",
        policyVersion: "learning_plan_v1",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      const preparation = await ctx.db
        .query("learningProfilePreparations")
        .unique();
      if (preparation) {
        await ctx.db.patch(preparation._id, {
          status: "ready",
          generatedTermCount: preparation.requestedTermCount,
          generatedReadingCount: preparation.requestedReadingCount,
          learningPlanId: planId,
          completedAt: now,
          updatedAt: now,
        });
      }
    });

    await expect(asUser.query(
      api.domains.learning_profile.preparation_interface.getGate,
      { learningProfileId },
    )).resolves.toMatchObject({ status: "ready", welcomeCompleted: false });
    await asUser.mutation(
      api.domains.learning_profile.preparation_interface.completeWelcome,
      { learningProfileId },
    );
    await expect(asUser.query(
      api.domains.learning_profile.preparation_interface.getGate,
      { learningProfileId },
    )).resolves.toMatchObject({ status: "ready", welcomeCompleted: true });
  });

  it("keeps learner-account and language-profile updates separate", async () => {
    const { asUser, learningProfileId } = await completedProfile();

    await asUser.mutation(api.domains.identity.interface.updateProfile, { displayName: "Farzin" });
    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      interests: ["formula_one", "physics", "formula_one"],
    });

    const [learner, profile] = await Promise.all([
      asUser.query(api.domains.identity.interface.getCurrentProfile, {}),
      asUser.query(api.domains.learning_profile.interface.getActive, {}),
    ]);
    expect(learner).toMatchObject({ displayName: "Farzin" });
    expect(learner).not.toHaveProperty("domains");
    expect(profile).toMatchObject({
      interestAreas: ["news_events", "science"],
      interests: ["formula_one", "physics"],
    });
  });

  it("refreshes only pending Activities in an older same-day Learning Plan", async () => {
    const { t, asUser, learningProfileId } = await completedProfile();
    const {
      planId,
      oldActivityId,
      completedActivityId,
      localDate,
      timeZone,
    } = await t.run(async (ctx) => {
      const now = Date.now();
      const schedule = await ctx.db
        .query("coachSchedules")
        .withIndex("by_learningProfileId", (q) =>
          q.eq("learningProfileId", learningProfileId),
        )
        .unique();
      const timeZone = schedule?.timeZone ?? "UTC";
      const localDate = localDateAt(now, timeZone);
      const preparation = await ctx.db
        .query("learningProfilePreparations")
        .unique();
      if (preparation) {
        await ctx.db.patch(preparation._id, {
          status: "preparing_plan",
          startedAt: now,
          generatedTermCount: preparation.requestedTermCount,
          generatedReadingCount: preparation.requestedReadingCount,
          updatedAt: now,
        });
      }
      const oldReadingId = await ctx.db.insert("digestItems", {
        learningProfileId,
        title: "Old reading",
        topic: "old",
        paragraphs: [],
        wordCount: 0,
        estimatedReadTime: 0,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: localDate,
        lastReadAt: null,
        completedAt: null,
        createdAt: now - 2_000,
      });
      await ctx.db.insert("digestItems", {
        learningProfileId,
        title: "New prepared reading",
        topic: "new",
        paragraphs: [],
        wordCount: 0,
        estimatedReadTime: 0,
        status: "unread",
        readProgress: 0,
        currentSentenceIndex: 0,
        isBookmarked: false,
        isDeleted: false,
        generatedForDate: localDate,
        lastReadAt: null,
        completedAt: null,
        createdAt: now,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate,
        timeZone,
        status: "active",
        policyVersion: "learning_plan_v1",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now - 1_000,
        updatedAt: now - 1_000,
      });
      const oldActivityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "digest_unread",
        family: "input",
        title: "Read “Old reading”",
        detail: "Old",
        reasonCode: "digest_waiting",
        status: "pending",
        launch: { kind: "digest", digestItemId: oldReadingId },
        availability: "anytime",
        selectionScore: 1,
        createdAt: now - 1_000,
        updatedAt: now - 1_000,
      });
      const completedActivityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 1,
        cycle: 0,
        activityId: "practice_review",
        family: "retrieval",
        title: "Review five Terms",
        detail: "Already completed",
        reasonCode: "review_due",
        status: "completed",
        launch: {
          kind: "practice",
          mode: "smart",
          size: 5,
          sessionPurpose: "review",
        },
        availability: "anytime",
        selectionScore: 1,
        completedAt: now - 500,
        createdAt: now - 1_000,
        updatedAt: now - 500,
      });
      return { planId, oldActivityId, completedActivityId, localDate, timeZone };
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await t.mutation(
        internal.domains.learning_plan.interface.ensureForPreparation,
        { learningProfileId },
      );
    }

    const activities = await t.run(async (ctx) =>
      ctx.db
        .query("masteryMissions")
        .withIndex("by_planId_and_ordinal", (q) => q.eq("planId", planId))
        .collect(),
    );
    expect(activities.find((activity) => activity._id === oldActivityId)?.status)
      .toBe("replaced");
    expect(activities.find((activity) => activity._id === completedActivityId)?.status)
      .toBe("completed");
    const liveActivities = activities.filter((activity) => activity.status !== "replaced");
    expect(new Set(liveActivities.map((activity) => activity.ordinal)).size)
      .toBe(liveActivities.length);
    expect(liveActivities.some((activity) =>
      activity.status === "pending"
      && activity.title === "Read “New prepared reading”"
    )).toBe(true);
    await expect(asUser.query(
      api.domains.learning_plan.interface.getOverview,
      { learningProfileId, localDate, timeZone },
    )).resolves.toMatchObject({
      plan: {
        totalCount: liveActivities.length,
        activities: expect.arrayContaining([
          expect.objectContaining({ title: "Read “New prepared reading”" }),
        ]),
      },
    });
  });

  it("rejects interests outside the accepted catalogue", async () => {
    const { asUser, learningProfileId } = await completedProfile();
    await expect(asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      interests: ["formula_one", "invented_topic"],
    })).rejects.toThrow("Choose interests from the available list");
  });

  it("persists, preserves, and clears an expression style through profile updates", async () => {
    const { asUser, learningProfileId } = await completedProfile();

    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      languageArchetype: "it-passionate",
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({ languageArchetype: "it-passionate" });

    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      desiredLanguageSelf: { contexts: ["work"], qualities: ["diplomatic"] },
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({
        languageArchetype: "it-passionate",
        desiredLanguageSelf: { contexts: ["work"], qualities: ["diplomatic"] },
      });

    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      interests: ["formula_one"],
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({
        languageArchetype: "it-passionate",
        interests: ["formula_one"],
      });

    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      languageArchetype: null,
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({ languageArchetype: null });
  });

  it("rejects an expression style from another learning language", async () => {
    const { asUser, learningProfileId } = await completedProfile();

    await expect(asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      languageArchetype: "fr-poetic",
    })).rejects.toThrow("Choose an expression style for this learning language");
  });

  it("keeps expression style updates behind profile ownership", async () => {
    const { t, learningProfileId } = await completedProfile();
    const otherUser = t.withIdentity({
      tokenIdentifier: "test|learning-profile-other",
      subject: "test|learning-profile-other",
      email: "other@example.com",
    });
    await otherUser.mutation(api.domains.learning_profile.interface.create, {
      learningLanguage: "de",
    });

    await expect(otherUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId,
      languageArchetype: "it-elegant",
    })).rejects.toThrow("Learning profile not found");
  });
});
