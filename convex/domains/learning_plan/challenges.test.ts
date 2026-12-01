/// <reference types="vite/client" />

import { anyApi, type ApiFromModules } from "convex/server";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FEATURES } from "../../../src/constants/features";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { authoredChallengeByKey } from "../../../src/domains/challenges/packs";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { UNIFIED_READING_BASIS_VERSION } from "./level_readiness";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

const modules = import.meta.glob("/convex/**/*.*s");
const challenges = anyApi.domains.learning_plan.challenges_interface as
  unknown as ApiFromModules<{ challenges: typeof import("./challenges_interface") }>["challenges"];
const planApi = api.domains.learning_plan.interface;
const now = Date.parse("2026-11-30T12:00:00Z");
const today = { localDate: "2026-11-30", timeZone: "UTC" };
const challengeKey = "it_bar_restaurant";
const pack = authoredChallengeByKey(challengeKey)!;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(now);
});
afterEach(() => vi.useRealTimers());

async function learnerFixture() {
  const t = convexTest(schema, modules);
  const identity = {
    subject: "challenge-learner",
    tokenIdentifier: "test|challenge-learner",
  };
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      proficiency: 0,
      setupStatus: "completed",
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      createdAt: now,
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return { t, learner: t.withIdentity(identity), ...ids };
}

it("enrolls once and resumes a paused Challenge in place", async () => {
  const { t, learner, learningProfileId } = await learnerFixture();
  const args = { learningProfileId, challengeKey };
  const [first, retry] = await Promise.all([
    learner.mutation(challenges.enrollChallenge, args),
    learner.mutation(challenges.enrollChallenge, args),
  ]);
  expect([first.created, retry.created].sort()).toEqual([false, true]);
  expect(retry.enrollmentId).toBe(first.enrollmentId);
  expect(retry.revision).toBe(first.revision);
  const secondStep = pack.steps[1]!.stepKey;
  await t.run((ctx) => ctx.db.patch(first.enrollmentId, {
    status: "paused", currentStepKey: secondStep,
  }));
  expect(await learner.mutation(challenges.enrollChallenge, args)).toMatchObject({
    enrollmentId: first.enrollmentId,
    currentStepKey: secondStep,
    revision: first.revision + 1,
    created: false,
  });

  await expect(t.mutation(challenges.enrollChallenge, args)).rejects.toThrow();
  await t.run((ctx) => ctx.db.patch(learningProfileId, { language: "es" }));
  await expect(learner.mutation(challenges.enrollChallenge, args)).rejects.toThrow("Challenge not found");
});

it("records attempts once, advances only the current step, and completes the Challenge", async () => {
  const { t, learner, learningProfileId } = await learnerFixture();
  const args = { learningProfileId, challengeKey };
  const { enrollmentId } = await learner.mutation(challenges.enrollChallenge, args);
  const steps = [...pack.steps].sort((left, right) => left.order - right.order);
  const record = (index: number, sourceAttemptKey = `attempt-${index}`) =>
    learner.mutation(challenges.recordChallengeStepCompletion, {
      ...args,
      stepKey: steps[index]!.stepKey,
      criterionKeys: [steps[index]!.criterionKey],
      sourceAttemptKey,
    });

  // A result from a different step can be stored without moving the current step.
  const last = steps.length - 1;
  expect(await record(last, "preview-final")).toMatchObject({
    recorded: true, currentStepKey: steps[0]!.stepKey, completedSteps: 1,
  });
  expect(await record(0)).toMatchObject({
    recorded: true, currentStepKey: steps[1]!.stepKey, completedSteps: 2,
  });
  expect(await record(0)).toMatchObject({
    recorded: false, currentStepKey: steps[1]!.stepKey, completedSteps: 2,
  });
  for (let index = 1; index < last; index++) {
    expect(await record(index)).toMatchObject({
      currentStepKey: steps[index + 1]!.stepKey, enrollmentStatus: "active",
    });
  }
  expect(await record(last, "preview-final")).toMatchObject({
    recorded: false, enrollmentStatus: "active", currentStepKey: steps[last]!.stepKey,
  });
  expect(await record(last)).toEqual({
    recorded: true, enrollmentStatus: "completed", currentStepKey: null,
    completedSteps: steps.length, totalSteps: steps.length,
  });
  expect(await record(last)).toMatchObject({ recorded: false, enrollmentStatus: "completed" });
  expect(await t.run((ctx) => ctx.db.get(enrollmentId))).toMatchObject({
    status: "completed", completedAt: now, revision: steps.length + 1,
  });
});

it("projects the Everyday 1000 catalog and chooses one Continue action in priority order", async () => {
  const { t, learner, learningProfileId } = await learnerFixture();
  const catalog = () => learner.query(challenges.listChallenges, { learningProfileId });
  const next = () => learner.query(challenges.getContinueAction, { learningProfileId, ...today });
  expect(await catalog()).toMatchObject({
    everyday1000: null,
    authored: expect.arrayContaining([expect.objectContaining({
      challengeKey, status: "available", completedSteps: 0,
    })]),
  });
  expect(await next()).toMatchObject({ kind: "start_challenge" });
  const journeyId = await t.run((ctx) => ctx.db.insert("everydayTermJourneys", {
    learningProfileId,
    language: "it",
    status: "active",
    activePriority: 2,
    activeStep: 2,
    priority1Introduced: 250,
    priority1Mastered: 204,
    priority2Introduced: 20,
    priority2Mastered: 4,
    priority3Introduced: 0,
    priority3Mastered: 0,
    priority4Introduced: 0,
    priority4Mastered: 0,
    createdAt: now,
    updatedAt: now,
  }));
  expect((await catalog()).everyday1000).toEqual({
    enrolled: true, status: "active", introducedCount: 270, masteredCount: 208, totalCount: 1000,
  });
  expect(await next()).toMatchObject({ kind: "everyday_1000" });
  await t.run((ctx) => ctx.db.patch(journeyId, { lastStepCompletedOn: today.localDate }));
  expect(await next()).toMatchObject({ kind: "start_challenge" });
  await t.run((ctx) => ctx.db.patch(journeyId, { lastStepCompletedOn: undefined }));

  const { enrollmentId } = await learner.mutation(challenges.enrollChallenge, { learningProfileId, challengeKey });
  const action = await next();
  expect(action.kind).toBe("challenge_step");
  expect(JSON.parse(action.routeIntentJson)).toMatchObject({
    challengeKey, edition: pack.edition, stepKey: pack.steps[0]!.stepKey, channel: pack.steps[0]!.preferredChannel,
  });
  expect((await catalog()).authored.find((entry) => entry.challengeKey === challengeKey)).toMatchObject({
    status: "active", currentStepKey: pack.steps[0]!.stepKey,
  });

  await t.run(async (ctx) => {
    await ctx.db.patch(journeyId, { status: "complete" });
    await ctx.db.patch(enrollmentId, { status: "completed", currentStepKey: "", completedAt: now });
  });
  expect(await next()).toMatchObject({ kind: "practice" });
});

it("counts each consumed reading source once and rebases an existing examination anchor", async () => {
  const { t, learner, learningProfileId } = await learnerFixture();
  const dayAgo = now - 86_400_000;
  const { importedId, labId } = await t.run(async (ctx) => {
    const importedId = await ctx.db.insert("digestItems", {
      learningProfileId,
      title: "A saved import",
      topic: "Travel",
      origin: "imported",
      paragraphs: [],
      wordCount: 3,
      estimatedReadTime: 60,
      status: "complete",
      readProgress: 100,
      currentSentenceIndex: 0,
      isBookmarked: false,
      isDeleted: false,
      generatedForDate: "2026-11-29",
      lastReadAt: dayAgo,
      completedAt: dayAgo,
      createdAt: dayAgo,
    });
    const sessionId = await ctx.db.insert("chatSessions", {
      learningProfileId, turnCount: 0, createdAt: now, updatedAt: now,
    });
    const piece = {
      learningProfileId, sessionId, status: "ready" as const,
      request: {
        format: "article" as const, topic: "Travel", topicSource: "custom" as const,
        length: "short" as const, difficulty: "adaptive" as const, language: "it",
      },
      completedAt: now, createdAt: now, updatedAt: now,
    };
    const labId = await ctx.db.insert("readingLabPieces", piece);
    await ctx.db.insert("readingLabPieces", piece);
    for (let index = 0; index < 10; index++) {
      await ctx.db.insert("terms", {
        learningProfileId, language: "it", term: `Term ${index}`, termLower: `term ${index}`,
        meanings: [], favorite: false, status: index < 3 ? 4 : 1, reviewCount: 1,
        lastReviewedAt: now, createdAt: dayAgo, updatedAt: now,
      });
    }
    const examinationId = await ctx.db.insert("examinations", {
      learningProfileId, startingLevel: 0, policyVersion: "test", status: "completed",
      tasks: [], taskIndex: 0, questionIndex: 0, timeZone: "UTC", reviewRevision: 0,
      startedAt: now, updatedAt: now, completedAt: now,
    });
    await ctx.db.patch(learningProfileId, {
      examinationProgress: { examinationId, level: 0, readiness: 61, evidenceReadiness: 88 },
    });
    return { importedId, labId };
  });

  const overview = () => learner.query(planApi.getOverview, { learningProfileId, ...today });
  expect((await overview()).stats.completedReadingCount).toBe(1);
  expect((await overview()).level).toMatchObject({ readiness: 61, assessmentReady: false });

  const markRead = () => learner.mutation(api.domains.reading.lab_interface.markRead, { id: labId });
  expect(await markRead()).toEqual({ markedRead: true });
  expect(await markRead()).toEqual({ markedRead: false });
  await t.run(async (ctx) => {
    await ctx.db.patch(labId, { savedAt: now });
    await ctx.db.patch(importedId, { isBookmarked: true, status: "in_progress" });
  });
  // Reopening the imported reading retains the first completion timestamp.
  expect((await overview()).stats.completedReadingCount).toBe(2);
  await t.run((ctx) => ctx.db.patch(importedId, { status: "complete" }));
  expect((await overview()).level).toMatchObject({ readiness: 61, assessmentReady: true });
  await learner.mutation(planApi.ensureToday, { learningProfileId, ...today });
  expect(await t.run((ctx) => ctx.db.get(learningProfileId))).toMatchObject({
    readinessBasisVersion: UNIFIED_READING_BASIS_VERSION,
    examinationProgress: { readiness: 61, evidenceReadiness: 100 },
  });
  expect((await overview()).level).toMatchObject({ readiness: 61, assessmentReady: true });
});

it("keeps historical reading launches and opens eligible coach work on demand", async () => {
  const defaultFlags = { ...FEATURES };
  Object.assign(FEATURES, { DAILY_DELIVERY_ENABLED: false, CALENDAR_GATED_ACCESS_ENABLED: false });
  try {
    const { t, learner, userId, learningProfileId } = await learnerFixture();
    const { availableId, oldReadingId, retiredId, unreadId } = await t.run(async (ctx) => {
      const unreadId = await ctx.db.insert("digestItems", {
        learningProfileId, origin: "daily", title: "Daily reading", topic: "Travel",
        paragraphs: [], wordCount: 3, estimatedReadTime: 60, status: "unread",
        readProgress: 0, currentSentenceIndex: 0, isBookmarked: false, isDeleted: false,
        generatedForDate: today.localDate, lastReadAt: null, completedAt: null, createdAt: now,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, ...today, language: "it", status: "active",
        policyVersion: LEARNING_PLAN_POLICY_VERSION, cycle: 0, swapUsed: false,
        supplementalAdded: false, publishedAt: now, createdAt: now, updatedAt: now,
      });
      const mission = {
        learningProfileId, planId, language: "it" as const, cycle: 0 as const,
        title: "Today's activity", detail: "Try it yourself", reasonCode: "test",
        selectionScore: 1, createdAt: now, updatedAt: now,
      };
      const availableId = await ctx.db.insert("masteryMissions", {
        ...mission, ordinal: 0, activityId: "roleplay", family: "production", status: "blocked",
        launch: { kind: "roleplay", situation: "At the bar", difficulty: "simple", pressure: "gentle", castMode: "one" },
      });
      const oldReadingId = await ctx.db.insert("masteryMissions", {
        ...mission, ordinal: 1, activityId: "digest_unread", family: "input", status: "in_progress",
        launch: { kind: "digest", digestItemId: unreadId },
      });
      await ctx.db.insert("masteryMissions", {
        ...mission, ordinal: 2, activityId: "completed-reading", family: "input", status: "completed",
        launch: { kind: "digest", digestItemId: unreadId }, completedAt: now,
      });
      const retiredId = await ctx.db.insert("masteryMissions", {
        ...mission, ordinal: 3, activityId: "digest_unread", family: "input", status: "pending",
        launch: { kind: "digest", digestItemId: unreadId },
      });
      return { availableId, oldReadingId, retiredId, unreadId };
    });
    const overview = () => learner.query(planApi.getOverview, { learningProfileId, ...today });
    const open = (activityId: typeof availableId) =>
      learner.mutation(planApi.openActivity, { learningProfileId, activityId });
    const existingPlan = (await overview()).plan;
    expect(existingPlan?.activities).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: availableId, availability: "anytime", status: "pending" }),
      expect.objectContaining({ activityId: "completed-reading", status: "completed", launchKind: "reading" }),
    ]));
    expect(existingPlan?.activities.some((activity) => activity.id === retiredId)).toBe(false);
    await learner.mutation(planApi.ensureToday, { learningProfileId, ...today });
    expect((await t.run((ctx) => ctx.db.get(retiredId)))?.status).toBe("replaced");
    expect(await open(availableId)).toMatchObject({ kind: "roleplay" });
    expect(await open(oldReadingId)).toEqual({ kind: "reading", readingId: unreadId });

    await t.run((ctx) => ctx.db.insert("aiUsage", {
      userId, date: today.localDate, kind: "roleplay_scenario",
      count: SAFE_COACH_POLICY.operationalAiLimits.roleplay_scenario!, updatedAt: now,
    }));
    await expect(open(availableId)).rejects.toThrow("AI_DAILY_LIMIT_REACHED");
    expect((await overview()).plan?.activities.find((activity) => activity.id === availableId))
      .toMatchObject({ status: "blocked" });

    vi.setSystemTime(now + 86_400_000);
    const tomorrow = { ...today, localDate: "2026-12-01" };
    await learner.mutation(planApi.ensureToday, { learningProfileId, ...tomorrow });
    const nextPlan = await learner.query(planApi.getOverview, { learningProfileId, ...tomorrow });
    expect(nextPlan.plan?.activities.some((activity) => activity.activityId === "digest_unread")).toBe(false);
  } finally {
    Object.assign(FEATURES, defaultFlags);
  }
});
