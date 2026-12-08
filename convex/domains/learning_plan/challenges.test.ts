/// <reference types="vite/client" />

import { anyApi, type ApiFromModules } from "convex/server";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SAFE_COACH_POLICY } from "../coach_access/coach_policy";
import { authoredChallengeByKey } from "../../../shared/challenges/packs";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { UNIFIED_READING_BASIS_VERSION } from "./level_readiness";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";
import { bindChallengeExercise, recordLockInStepMet } from "./lock_in";
import { isRoleplayStep } from "../../../shared/challenges/model";
import { recordActivityEvidence } from "./activity_evidence";
import { recordExamVerdict } from "./challenge_exam";
import { internal } from "../../_generated/api";

const modules = import.meta.glob("/convex/**/*.*s");
const challenges = anyApi.domains.learning_plan.challenges_interface as
  unknown as ApiFromModules<{ challenges: typeof import("./challenges_interface") }>["challenges"];
const planApi = api.domains.learning_plan.interface;
const now = Date.parse("2026-11-30T12:00:00Z");
const today = { localDate: "2026-11-30", timeZone: "UTC" };
const challengeKey = "it_bar_restaurant";
const pack = authoredChallengeByKey(challengeKey)!;
const roleplaySteps = pack.steps.filter(isRoleplayStep);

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

async function lockInFixture() {
  const fixture = await learnerFixture();
  const { learner, learningProfileId } = fixture;
  const dated = { learningProfileId, ...today };
  return {
    ...fixture,
    dated,
    start: (key = challengeKey) => learner.mutation(challenges.start, { ...dated, challengeKey: key }),
    ensureToday: () => learner.mutation(planApi.ensureToday, dated),
    todayActivities: async () => ((await learner.query(planApi.getOverview, dated)).plan?.activities ?? [])
      .filter((activity) => activity.lockIn),
    lockIn: () => learner.query(challenges.getLockIn, dated),
  };
}

it("makes one lock-in's block today's plan, with its phrases in the Library", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  expect(await start()).toEqual({ endsOn: "2026-12-06" });
  const block = await todayActivities();
  expect(block.map(({ lockIn, minutes, launchKind }) => ({ lockIn, minutes, launchKind }))).toEqual([
    { lockIn: true, minutes: 10, launchKind: "practice" },
    { lockIn: true, minutes: 20, launchKind: "guided_learning" },
    { lockIn: true, minutes: 15, launchKind: "roleplay" },
  ]);
  const terms = await t.run((ctx) => ctx.db.query("terms").collect());
  expect(terms.filter((term) => term.labels?.includes(pack.libraryLabel))).toHaveLength(
    pack.steps.flatMap((step) => step.phrases).length);
  expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect()).then((rows) =>
    rows.filter((row) => row.family === "capture"))).toHaveLength(0);
  expect(await learner.mutation(planApi.openActivity, { learningProfileId: dated.learningProfileId, activityId: block[2]!.id }))
    .toMatchObject({ kind: "roleplay", exerciseRef: { challengeKey, agreementId: expect.any(String), criterionKey: roleplaySteps[0]!.criterionKey } });
  expect(await lockIn()).toMatchObject({
    status: "active", day: 1, days: 7, daysLeft: 7, metCount: 0, needsMood: true,
    today: { minutes: 45, minutesLeft: 45, parts: 3, partsDone: 0, canKeepGoing: false },
  });

  await start("it_everyday_states");
  const catalog = await learner.query(challenges.listChallenges, dated);
  expect(catalog.find((item) => item.challengeKey === challengeKey)?.status).toBe("stopped");
  const switched = await todayActivities();
  expect(switched.length).toBeGreaterThan(0);
  expect(switched.every((activity) => activity.activityId.startsWith("lock_in:it_everyday_states:"))).toBe(true);
});

it("advances on a met step, completes on the final test, and ignores results after the deadline", async () => {
  const { t, learningProfileId, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const steps = [...roleplaySteps].sort((left, right) => left.order - right.order);
  const meet = (index: number, sourceAttemptKey = `roleplay:${index}`) => t.run((ctx) => recordLockInStepMet(ctx, {
    learningProfileId, challengeKey, outcomeKey: steps[index]!.outcomeKey, roleplayStartedAt: Date.now(),
    criterionKey: steps[index]!.criterionKey, sourceAttemptKey, now: Date.now(),
  }));

  await meet(1);
  expect((await lockIn())?.steps.find((step) => step.current)?.stepKey).toBe(steps[0]!.stepKey);
  await meet(0);
  await meet(0);
  expect(await lockIn()).toMatchObject({ metCount: 2 });
  expect((await lockIn())?.steps.find((step) => step.current)?.stepKey).toBe(steps[2]!.stepKey);

  vi.setSystemTime(Date.parse("2026-12-07T12:00:00Z"));
  const later = { learningProfileId, localDate: "2026-12-07", timeZone: "UTC" };
  await meet(2);
  expect(await t.run((ctx) => ctx.db.query("challengeStepResults").collect())).toHaveLength(2);
  await t.withIdentity({ subject: "challenge-learner", tokenIdentifier: "test|challenge-learner" })
    .mutation(planApi.ensureToday, later);
  const agreement = await t.run((ctx) => ctx.db.query("planAgreements").unique());
  expect(agreement?.status).toBe("deadline_passed");

  vi.setSystemTime(now + 3_600_000);
  await start();
  expect(await lockIn()).toMatchObject({ status: "active", metCount: 0 });
  await meet(steps.length - 1, "roleplay:final");
  expect(await lockIn()).toMatchObject({ status: "completed" });
});

it("a late roleplay verdict counts only toward the attempt it was started in", async () => {
  const { t, learner, learningProfileId, dated, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const first = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  const finalStep = [...roleplaySteps].sort((left, right) => left.order - right.order).at(-1)!;
  const roleplayStartedAt = Date.now();
  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  vi.setSystemTime(now + 60_000);
  await start();
  const verdict = (agreementId: typeof first._id | undefined, startedAt: number) => t.run((ctx) => recordLockInStepMet(ctx, {
    learningProfileId, challengeKey, agreementId, roleplayStartedAt: startedAt,
    outcomeKey: finalStep.outcomeKey, criterionKey: finalStep.criterionKey, sourceAttemptKey: "roleplay:late", now: Date.now(),
  }));
  await verdict(first._id, roleplayStartedAt);
  await verdict(undefined, roleplayStartedAt);
  expect(await lockIn()).toMatchObject({ status: "active", metCount: 0 });
  expect(await t.run((ctx) => ctx.db.query("challengeStepResults").collect())).toEqual([]);
});

it("binds a Challenge roleplay to the running attempt, whatever attempt the client names", async () => {
  const { t, learner, learningProfileId, dated, start, ensureToday } = await lockInFixture();
  await ensureToday();
  await start();
  const first = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  const step = roleplaySteps[0]!;
  const ref = {
    challengeKey, agreementId: first._id, edition: 1, outcomeKey: step.outcomeKey,
    criterionKey: step.criterionKey, variantKey: step.variantKey, rubricVersion: step.rubricVersion,
  };
  expect(await t.run((ctx) => bindChallengeExercise(ctx, learningProfileId, ref))).not.toHaveProperty("agreementId");
  vi.setSystemTime(now + 60_000);
  await start();
  const second = await t.run((ctx) => ctx.db.query("planAgreements").withIndex("by_learningProfileId_and_status", (q) =>
    q.eq("learningProfileId", learningProfileId).eq("status", "active")).unique());
  expect(await t.run((ctx) => bindChallengeExercise(ctx, learningProfileId, ref))).toMatchObject({ agreementId: second!._id });
});

it("hides a completed attempt once the Challenge was restarted and stopped", async () => {
  const { t, learner, learningProfileId, dated, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const finalStep = [...roleplaySteps].sort((left, right) => left.order - right.order).at(-1)!;
  await t.run((ctx) => recordLockInStepMet(ctx, {
    learningProfileId, challengeKey, roleplayStartedAt: Date.now(),
    outcomeKey: finalStep.outcomeKey, criterionKey: finalStep.criterionKey, sourceAttemptKey: "roleplay:final", now: Date.now(),
  }));
  expect(await lockIn()).toMatchObject({ status: "completed" });
  vi.setSystemTime(now + 60_000);
  await start();
  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  expect(await lockIn()).toBeNull();
});

it("refuses to stop or extend a restarted Challenge from a card that showed the earlier attempt", async () => {
  const { t, learner, dated, start, ensureToday } = await lockInFixture();
  await ensureToday();
  await start();
  const shown = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  await learner.mutation(challenges.stop, { ...dated, challengeKey, agreementId: shown._id });
  vi.setSystemTime(now + 60_000);
  await start();
  await expect(learner.mutation(challenges.stop, { ...dated, challengeKey, agreementId: shown._id })).rejects.toThrow("changed");
  await expect(learner.mutation(challenges.extend, { ...dated, challengeKey, agreementId: shown._id })).rejects.toThrow("changed");
});

it("keeps every Keep Going block visible until the day is full", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  for (let round = 0; round < 20; round += 1) {
    await t.run(async (ctx) => {
      for (const activity of await todayActivities()) {
        if (activity.status !== "completed") await ctx.db.patch(activity.id, { status: "completed", completedAt: now });
      }
    });
    if (!(await lockIn())?.today.canKeepGoing) break;
    await learner.mutation(challenges.keepGoingToday, dated);
    expect((await todayActivities()).some((activity) => activity.status === "pending")).toBe(true);
  }
  expect((await lockIn())?.today.canKeepGoing).toBe(false);
  await expect(learner.mutation(challenges.keepGoingToday, dated)).rejects.toThrow();
});

it("lightens a low day, keeps going after the block, and extends once", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  await learner.mutation(api.domains.learner_state.mood_interface.respond, { ...dated, response: "low" });
  const light = await todayActivities();
  expect(light.map((activity) => activity.launchKind)).toEqual(["practice", "roleplay"]);
  expect(await lockIn()).toMatchObject({ needsMood: false, today: { minutes: 25 } });

  await expect(learner.mutation(challenges.keepGoingToday, dated)).rejects.toThrow("Finish today's block first");
  await t.run(async (ctx) => {
    for (const activity of light) await ctx.db.patch(activity.id, { status: "completed", completedAt: now });
  });
  expect((await lockIn())?.today.canKeepGoing).toBe(true);
  await learner.mutation(challenges.keepGoingToday, dated);
  expect((await todayActivities()).filter((activity) => activity.status === "pending")).toHaveLength(3);

  expect(await learner.mutation(challenges.extend, { ...dated, challengeKey })).toEqual({ endsOn: "2026-12-09" });
  await expect(learner.mutation(challenges.extend, { ...dated, challengeKey })).rejects.toThrow("already extended");
  expect(await lockIn()).toMatchObject({ days: 10, canExtend: false });

  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  expect(await lockIn()).toBeNull();
  await ensureToday();
  expect((await todayActivities()).some((activity) => activity.status === "pending")).toBe(false);
});

it("lets L2 make today a light day by dropping only the learn part, with Undo", async () => {
  const { t, learner, learningProfileId, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const block = await todayActivities();
  const learn = block.find((activity) => activity.launchKind === "guided_learning")!;
  const practice = block.find((activity) => activity.launchKind === "practice")!;
  const { learnRow, practiceRow, generalConversationId } = await t.run(async (ctx) => ({
    learnRow: (await ctx.db.get(learn.id))!,
    practiceRow: (await ctx.db.get(practice.id))!,
    generalConversationId: await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now }),
  }));
  const runId = `turn:${generalConversationId}:tired`;
  const change = (activity: typeof learnRow, operationKey: string) =>
    t.mutation(internal.domains.learning_plan.plan_changes_interface.l2Change, {
      actor: { kind: "l2", learningProfileId, runId },
      activityId: activity._id, revision: activity.updatedAt, family: null,
      note: "You're wiped, so just the practice and the scene today.", operationKey, generalConversationId,
    });

  await expect(change(practiceRow, `${runId}:practice`)).rejects.toThrow("propose a change instead");
  const light = await change(learnRow, `${runId}:change_plan`);
  expect(light).toMatchObject({ kind: "light_day", before: learn.title, after: null });
  expect((await todayActivities()).map((activity) => activity.launchKind)).toEqual(["practice", "roleplay"]);
  expect(await lockIn()).toMatchObject({ today: { minutes: 25 } });
  const listToday = api.domains.learning_plan.plan_changes_interface.listToday;
  expect(await learner.query(listToday, { learningProfileId }))
    .toMatchObject([{ kind: "light_day", before: learn.title, after: null, canUndo: true }]);

  await learner.mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId: light.changeId });
  expect((await todayActivities()).map((activity) => activity.launchKind)).toEqual(["practice", "guided_learning", "roleplay"]);
  expect(await learner.query(listToday, { learningProfileId }))
    .toMatchObject([{ kind: "light_day", status: "undone", canUndo: false }]);
});

it("prepares the new day's block when Keep Going is tapped on yesterday's view after midnight", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities } = await lockInFixture();
  await ensureToday();
  await start();
  await t.run(async (ctx) => {
    for (const activity of await todayActivities()) await ctx.db.patch(activity.id, { status: "completed", completedAt: now });
  });
  vi.setSystemTime(Date.parse("2026-12-01T00:00:30Z"));
  await learner.mutation(challenges.keepGoingToday, dated);
  const overview = await learner.query(planApi.getOverview, dated);
  expect(overview.localDate).toBe("2026-12-01");
  expect(overview.plan?.activities.filter((activity) => activity.lockIn && activity.status === "pending").length).toBeGreaterThan(0);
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
});

it("gives a Challenge restarted the same day a fresh block, and archives a removed custom Challenge", async () => {
  const { t, learner, dated, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  await t.run(async (ctx) => {
    const part = (await ctx.db.query("masteryMissions").collect()).find((row) => row.activityId.startsWith("lock_in:"));
    await ctx.db.patch(part!._id, { status: "completed" });
  });
  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  vi.setSystemTime(now + 3_600_000);
  await start();
  expect((await lockIn())?.today).toMatchObject({ parts: 3, partsDone: 0, canKeepGoing: false });

  const custom = { ...pack, challengeKey: "custom_restart", finale: undefined };
  await t.run((ctx) => ctx.db.insert("customChallenges", {
    learningProfileId: dated.learningProfileId, challengeKey: custom.challengeKey, status: "draft", request: "test",
    challenge: { ...custom, steps: roleplaySteps.map(({ entries: _e, lifeMissionId: _l, ...step }) => step) },
    createdAt: now, updatedAt: now,
  }));
  await start(custom.challengeKey);
  await expect(learner.mutation(challenges.removeCustom, { learningProfileId: dated.learningProfileId, challengeKey: custom.challengeKey }))
    .rejects.toThrow("Stop your current challenge first");
  await learner.mutation(challenges.stop, { ...dated, challengeKey: custom.challengeKey });
  await learner.mutation(challenges.removeCustom, { learningProfileId: dated.learningProfileId, challengeKey: custom.challengeKey });
  expect(await t.run((ctx) => ctx.db.query("customChallenges").unique())).toMatchObject({ status: "archived" });
  const listed = await learner.query(challenges.listChallenges, dated);
  expect(listed.some((item) => item.challengeKey === custom.challengeKey)).toBe(false);
});

it("counts a prep step when its parts are done, and lets L2's exam verdict decide the Challenge", async () => {
  const { t, learner, userId, learningProfileId, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start("it_grammar_basics");
  const block = await todayActivities();
  expect(block.map(({ minutes, launchKind }) => ({ minutes, launchKind }))).toEqual([
    { minutes: 10, launchKind: "practice" },
    { minutes: 20, launchKind: "guided_learning" },
  ]);
  expect(await learner.mutation(planApi.openActivity, { learningProfileId, activityId: block[1]!.id }))
    .toMatchObject({ kind: "guided_learning", selection: { mode: "lesson", topicId: "it.a1.nouns-and-articles" } });

  const finish = (activity: (typeof block)[number], sourceKind: "practice_session" | "guided_learning_session") =>
    t.run(async (ctx) => {
      const row = (await ctx.db.get(activity.id))!;
      await recordActivityEvidence(ctx, {
        userId, learningProfileId, activityId: activity.id, sourceKind, sourceId: `${sourceKind}:${activity.id}`,
        family: row.family, launchKind: activity.launchKind === "reading" ? "reading" : row.launch.kind as "practice",
        credits: 1, occurredAt: Date.now(),
      });
    });
  await finish(block[0]!, "practice_session");
  expect(await lockIn()).toMatchObject({ metCount: 0 });
  await finish(block[1]!, "guided_learning_session");
  expect(await lockIn()).toMatchObject({ metCount: 1, today: { parts: 2, partsDone: 2, canKeepGoing: true } });
  expect((await lockIn())?.steps.find((step) => step.current)?.stepKey).toBe("grammar_basics_plurals");

  const agreement = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  await t.run((ctx) => ctx.db.patch(agreement._id, { currentStepKey: "grammar_basics_exam" }));
  vi.setSystemTime(Date.parse("2026-12-01T12:00:00Z"));
  const tomorrow = { learningProfileId, localDate: "2026-12-01", timeZone: "UTC" };
  await learner.mutation(planApi.ensureToday, tomorrow);
  const examDay = ((await learner.query(planApi.getOverview, tomorrow)).plan?.activities ?? []).filter((item) => item.lockIn);
  expect(examDay.map(({ launchKind, minutes }) => ({ launchKind, minutes }))).toEqual([{ launchKind: "challenge_exam", minutes: 15 }]);

  const examApi = anyApi.domains.learning_plan.challenge_exam as unknown as ApiFromModules<{
    exam: typeof import("./challenge_exam");
  }>["exam"];
  const opened = await learner.mutation(planApi.openActivity, { learningProfileId, activityId: examDay[0]!.id });
  const coachSessionId = "examSessionId" in opened ? opened.examSessionId : null;
  expect(coachSessionId).not.toBeNull();
  expect(await learner.mutation(planApi.openActivity, { learningProfileId, activityId: examDay[0]!.id })).toMatchObject({ examSessionId: coachSessionId });
  expect(await learner.mutation(examApi.startExam, { learningProfileId, activityId: examDay[0]!.id })).toBe(coachSessionId);
  const conversation = (await t.run(async (ctx) => (await ctx.db.query("chatSessions").collect())
    .find((row) => row.challengeExam)))!;
  expect(conversation.challengeExam).toMatchObject({ status: "open", stepKey: "grammar_basics_exam" });
  const brief = await t.query(internal.domains.learning_plan.challenge_exam.forPrompt, { generalConversationId: conversation._id });
  expect(brief?.open).toBe(true);
  expect(brief?.prompt).toContain("THIS CHAT IS A CHALLENGE EXAM");
  expect(brief?.prompt).toContain("essere, avere and c'è");

  await t.run(async (ctx) => recordExamVerdict(ctx, (await ctx.db.get(conversation._id))!, { decision: "not_yet", feedback: "Plurals are missing." }));
  expect(await lockIn()).not.toBeNull();
  const afterMiss = await learner.query(challenges.getLockIn, { learningProfileId, localDate: "2026-12-01", timeZone: "UTC" });
  expect(afterMiss).toMatchObject({ status: "active", today: { partsDone: 1, canKeepGoing: true } });
  await expect(learner.mutation(examApi.startExam, { learningProfileId, activityId: examDay[0]!.id })).rejects.toThrow("finished");
  await t.run(async (ctx) => recordExamVerdict(ctx, (await ctx.db.get(conversation._id))!, { decision: "passed", feedback: "" }));
  expect(await t.run((ctx) => ctx.db.get(agreement._id))).toMatchObject({ status: "active" });

  await learner.mutation(challenges.keepGoingToday, { learningProfileId, localDate: "2026-12-01", timeZone: "UTC" });
  const retry = ((await learner.query(planApi.getOverview, tomorrow)).plan?.activities ?? [])
    .filter((item) => item.lockIn && item.status !== "completed");
  expect(retry.map(({ launchKind }) => launchKind)).toEqual(["challenge_exam"]);
  await learner.mutation(examApi.startExam, { learningProfileId, activityId: retry[0]!.id });
  const second = (await t.run(async (ctx) => (await ctx.db.query("chatSessions").collect())
    .find((row) => row.challengeExam?.planActivityId === retry[0]!.id)))!;
  await t.run(async (ctx) => recordExamVerdict(ctx, second, { decision: "passed", feedback: "All five shown." }));
  expect(await t.run((ctx) => ctx.db.get(agreement._id))).toMatchObject({ status: "verified" });
  expect(dated.learningProfileId).toBe(learningProfileId);
});
