import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isRoleplayStep } from "../../../shared/challenges/model";
import { authoredChallengeByKey } from "../../../shared/challenges/packs";
import { api, internal } from "../../_generated/api";
import { createTestAccount } from "../../platform/testing/account.fixture";
import { SAFE_COACH_POLICY } from "../coach_access/coach_policy";
import { recordActivityEvidence } from "./activity_evidence";
import { recordExamVerdict } from "./challenge_exam";
import { UNIFIED_READING_BASIS_VERSION } from "./level_readiness";
import { bindChallengeExercise, recordLockInStepMet } from "./lock_in";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

const challenges = api.domains.learning_plan.challenges_interface;
const examApi = api.domains.learning_plan.challenge_exam;
const planApi = api.domains.learning_plan.interface;
const now = Date.parse("2026-11-30T12:00:00Z");
const today = { localDate: "2026-11-30", timeZone: "UTC" };
const challengeKey = "it_bar_restaurant";
const pack = authoredChallengeByKey(challengeKey)!;
const roleplaySteps = [...pack.steps.filter(isRoleplayStep)].sort((a, b) => a.order - b.order);

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(now); });
afterEach(() => vi.useRealTimers());

async function lockInFixture() {
  const account = await createTestAccount({ subject: "challenge-learner", proficiency: 0, seedEntitlement: false, now });
  const dated = { learningProfileId: account.learningProfileId };
  return {
    ...account, dated,
    start: (key = challengeKey) => account.learner.mutation(challenges.start, { ...dated, challengeKey: key }),
    ensureToday: () => account.learner.mutation(planApi.ensureToday, dated),
    todayActivities: async () => ((await account.learner.query(planApi.getOverview, dated)).plan?.activities ?? []).filter((a) => a.lockIn),
    lockIn: () => account.learner.query(challenges.getLockIn, dated),
  };
}

it("builds a lock-in block with Library phrases, switches cleanly, restarts fresh same day, and guards custom archive", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  expect(await start()).toEqual({ endsOn: "2026-12-06" });
  const block = await todayActivities();
  expect(block.map(({ lockIn, minutes, launchKind }) => ({ lockIn, minutes, launchKind }))).toEqual([
    { lockIn: true, minutes: 10, launchKind: "practice" }, { lockIn: true, minutes: 20, launchKind: "guided_learning" }, { lockIn: true, minutes: 15, launchKind: "roleplay" },
  ]);
  expect((await t.run((ctx) => ctx.db.query("terms").collect())).filter((term) => term.labels?.includes(pack.libraryLabel))).toHaveLength(pack.steps.flatMap((s) => s.phrases).length);
  expect((await t.run((ctx) => ctx.db.query("activityEvidence").collect())).filter((r) => r.family === "capture")).toHaveLength(0);
  expect(await learner.mutation(planApi.openActivity, { learningProfileId: dated.learningProfileId, activityId: block[2]!.id }))
    .toMatchObject({ kind: "roleplay", exerciseRef: { challengeKey, agreementId: expect.any(String), criterionKey: roleplaySteps[0]!.criterionKey } });

  await start("it_everyday_states");
  expect((await learner.query(challenges.listChallenges, dated)).find((i) => i.challengeKey === challengeKey)?.status).toBe("stopped");
  expect((await todayActivities()).every((a) => a.activityId.startsWith("lock_in:it_everyday_states:"))).toBe(true);
  await t.run(async (ctx) => ctx.db.patch((await todayActivities())[0]!.id, { status: "completed" }));
  await learner.mutation(challenges.stop, { ...dated, challengeKey: "it_everyday_states" });
  vi.setSystemTime(now + 3_600_000);
  await start("it_everyday_states");
  expect((await lockIn())?.today).toMatchObject({ parts: 3, partsDone: 0, canKeepGoing: false });

  const customKey = "custom_restart";
  await t.run((ctx) => ctx.db.insert("customChallenges", {
    learningProfileId: dated.learningProfileId, challengeKey: customKey, status: "draft", request: "test",
    challenge: { ...pack, challengeKey: customKey, finale: undefined, steps: roleplaySteps.map((s) => { const step = { ...s }; delete step.entries; delete step.lifeMissionId; return step; }) }, createdAt: now, updatedAt: now,
  }));
  await start(customKey);
  await expect(learner.mutation(challenges.removeCustom, { learningProfileId: dated.learningProfileId, challengeKey: customKey })).rejects.toThrow("Stop your current challenge first");
  await learner.mutation(challenges.stop, { ...dated, challengeKey: customKey });
  await learner.mutation(challenges.removeCustom, { learningProfileId: dated.learningProfileId, challengeKey: customKey });
  expect(await t.run((ctx) => ctx.db.query("customChallenges").unique())).toMatchObject({ status: "archived" });
  expect((await learner.query(challenges.listChallenges, dated)).some((i) => i.challengeKey === customKey)).toBe(false);
});

it("advances on met steps, completes on the final test, and ignores verdicts after the deadline", async () => {
  const { t, learner, learningProfileId, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const meet = (i: number, sourceAttemptKey = `roleplay:${i}`) => t.run((ctx) => recordLockInStepMet(ctx, {
    learningProfileId, challengeKey, outcomeKey: roleplaySteps[i]!.outcomeKey, roleplayStartedAt: Date.now(), criterionKey: roleplaySteps[i]!.criterionKey, sourceAttemptKey, now: Date.now(),
  }));
  await meet(1);
  expect((await lockIn())?.steps.find((s) => s.current)?.stepKey).toBe(roleplaySteps[0]!.stepKey);
  await meet(0);
  await meet(0);
  expect(await lockIn()).toMatchObject({ metCount: 2 });
  expect((await lockIn())?.steps.find((s) => s.current)?.stepKey).toBe(roleplaySteps[2]!.stepKey);

  vi.setSystemTime(Date.parse("2026-12-07T12:00:00Z"));
  await meet(2);
  expect(await t.run((ctx) => ctx.db.query("challengeStepResults").collect())).toHaveLength(2);
  await learner.mutation(planApi.ensureToday, { learningProfileId });
  expect((await t.run((ctx) => ctx.db.query("planAgreements").unique()))?.status).toBe("deadline_passed");

  vi.setSystemTime(now + 3_600_000);
  await start();
  expect(await lockIn()).toMatchObject({ status: "active", metCount: 0 });
  await meet(roleplaySteps.length - 1, "roleplay:final");
  expect(await lockIn()).toMatchObject({ status: "completed" });
});

it("fences roleplay verdicts and bindings per attempt, hides stopped restarts, and refuses stale-card actions", async () => {
  const { t, learner, learningProfileId, dated, start, ensureToday, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const first = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  const finalStep = roleplaySteps.at(-1)!;
  const startedAt = Date.now();
  const ref = { challengeKey, agreementId: first._id, edition: 1, outcomeKey: roleplaySteps[0]!.outcomeKey, criterionKey: roleplaySteps[0]!.criterionKey, variantKey: roleplaySteps[0]!.variantKey, rubricVersion: roleplaySteps[0]!.rubricVersion };

  await learner.mutation(challenges.stop, { ...dated, challengeKey, agreementId: first._id });
  expect(await t.run((ctx) => bindChallengeExercise(ctx, learningProfileId, ref))).not.toHaveProperty("agreementId");
  vi.setSystemTime(now + 60_000);
  await start();
  const second = (await t.run((ctx) => ctx.db.query("planAgreements").withIndex("by_learningProfileId_and_status", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "active")).unique()))!;
  expect(await t.run((ctx) => bindChallengeExercise(ctx, learningProfileId, ref))).toMatchObject({ agreementId: second._id });
  await expect(learner.mutation(challenges.stop, { ...dated, challengeKey, agreementId: first._id })).rejects.toThrow("changed");
  await expect(learner.mutation(challenges.extend, { ...dated, challengeKey, agreementId: first._id })).rejects.toThrow("changed");

  for (const agreementId of [first._id, undefined]) {
    await t.run((ctx) => recordLockInStepMet(ctx, { learningProfileId, challengeKey, agreementId, roleplayStartedAt: startedAt, outcomeKey: finalStep.outcomeKey, criterionKey: finalStep.criterionKey, sourceAttemptKey: "roleplay:late", now: Date.now() }));
  }
  expect(await lockIn()).toMatchObject({ status: "active", metCount: 0 });
  expect(await t.run((ctx) => ctx.db.query("challengeStepResults").collect())).toEqual([]);

  await t.run((ctx) => recordLockInStepMet(ctx, { learningProfileId, challengeKey, roleplayStartedAt: Date.now(), outcomeKey: finalStep.outcomeKey, criterionKey: finalStep.criterionKey, sourceAttemptKey: "roleplay:final", now: Date.now() }));
  expect(await lockIn()).toMatchObject({ status: "completed" });
  vi.setSystemTime(now + 120_000);
  await start();
  await learner.mutation(challenges.stop, { ...dated, challengeKey });
  expect(await lockIn()).toBeNull();
});

it("lightens a low day, caps Keep Going, extends once, and rolls over past midnight", async () => {
  const { t, learner, dated, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  await learner.mutation(api.domains.learner_state.mood_interface.respond, { ...dated, response: "low" });
  expect((await todayActivities()).map((a) => a.launchKind)).toEqual(["practice", "roleplay"]);
  expect(await lockIn()).toMatchObject({ needsMood: false, today: { minutes: 25 } });
  await expect(learner.mutation(challenges.keepGoingToday, dated)).rejects.toThrow("Finish today's block first");

  for (let round = 0; round < 20; round += 1) {
    await t.run(async (ctx) => { for (const a of await todayActivities()) if (a.status !== "completed") await ctx.db.patch(a.id, { status: "completed", completedAt: now }); });
    if (!(await lockIn())?.today.canKeepGoing) break;
    await learner.mutation(challenges.keepGoingToday, dated);
    expect((await todayActivities()).some((a) => a.status === "pending")).toBe(true);
  }
  expect((await lockIn())?.today.canKeepGoing).toBe(false);
  await expect(learner.mutation(challenges.keepGoingToday, dated)).rejects.toThrow();
  expect(await learner.mutation(challenges.extend, { ...dated, challengeKey })).toEqual({ endsOn: "2026-12-09" });
  await expect(learner.mutation(challenges.extend, { ...dated, challengeKey })).rejects.toThrow("already extended");
  expect(await lockIn()).toMatchObject({ days: 10, canExtend: false });

  vi.setSystemTime(Date.parse("2026-12-01T00:00:30Z"));
  await learner.mutation(challenges.keepGoingToday, dated);
  const rolled = await learner.query(planApi.getOverview, dated);
  expect(rolled.localDate).toBe("2026-12-01");
  expect(rolled.plan?.activities.some((a) => a.lockIn && a.status === "pending")).toBe(true);
  await learner.mutation(challenges.stop, { learningProfileId: dated.learningProfileId, challengeKey });
  expect(await learner.query(challenges.getLockIn, { learningProfileId: dated.learningProfileId })).toBeNull();
});

it("lets L2 make today a light day by dropping only the learn part, with Undo", async () => {
  const { t, learner, learningProfileId, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start();
  const block = await todayActivities();
  const learn = block.find((a) => a.launchKind === "guided_learning")!;
  const practice = block.find((a) => a.launchKind === "practice")!;
  const { learnRow, practiceRow, generalConversationId } = await t.run(async (ctx) => ({
    learnRow: (await ctx.db.get(learn.id))!, practiceRow: (await ctx.db.get(practice.id))!,
    generalConversationId: await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now }),
  }));
  const runId = `turn:${generalConversationId}:tired`;
  const change = (row: typeof learnRow, operationKey: string) => t.mutation(internal.domains.learning_plan.plan_changes_interface.l2Change, {
    actor: { kind: "l2", learningProfileId, runId }, activityId: row._id, revision: row.updatedAt, family: null, note: "Light day.", operationKey, generalConversationId,
  });
  await expect(change(practiceRow, `${runId}:p`)).rejects.toThrow("propose a change instead");
  const light = await change(learnRow, `${runId}:l`);
  expect(light).toMatchObject({ kind: "light_day", before: learn.title, after: null });
  expect((await todayActivities()).map((a) => a.launchKind)).toEqual(["practice", "roleplay"]);
  expect(await lockIn()).toMatchObject({ today: { minutes: 25 } });
  await learner.mutation(api.domains.learning_plan.plan_changes_interface.undo, { changeId: light.changeId });
  expect((await todayActivities()).map((a) => a.launchKind)).toEqual(["practice", "guided_learning", "roleplay"]);
  expect(await learner.query(api.domains.learning_plan.plan_changes_interface.listToday, { learningProfileId })).toMatchObject([{ kind: "light_day", status: "undone", canUndo: false }]);
});

it("counts consumed reading sources once, rebases exam anchors, keeps historical reading launches, and enforces AI limits", async () => {
  const { t, learner, userId, learningProfileId, dated } = await lockInFixture();
  const dayAgo = now - 86_400_000;
  const { importedId, labId, availableId, oldReadingId, retiredId, unreadId } = await t.run(async (ctx) => {
    const d = { learningProfileId, topic: "Travel", paragraphs: [], wordCount: 3, estimatedReadTime: 60, currentSentenceIndex: 0, isBookmarked: false, isDeleted: false };
    const importedId = await ctx.db.insert("digestItems", { ...d, title: "Import", origin: "imported", status: "complete", readProgress: 100, generatedForDate: "2026-11-29", lastReadAt: dayAgo, completedAt: dayAgo, createdAt: dayAgo });
    const unreadId = await ctx.db.insert("digestItems", { ...d, title: "Daily", origin: "daily", status: "unread", readProgress: 0, generatedForDate: today.localDate, lastReadAt: null, completedAt: null, createdAt: now });
    const sessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    const piece = { learningProfileId, sessionId, status: "ready" as const, request: { format: "article" as const, topic: "Travel", topicSource: "custom" as const, length: "short" as const, difficulty: "adaptive" as const, language: "it" }, completedAt: now, createdAt: now, updatedAt: now };
    const labId = await ctx.db.insert("readingLabPieces", piece);
    await ctx.db.insert("readingLabPieces", piece);
    for (let i = 0; i < 10; i++) await ctx.db.insert("terms", { learningProfileId, language: "it", term: `T${i}`, termLower: `t${i}`, meanings: [], favorite: false, status: i < 3 ? 4 : 1, reviewCount: 1, lastReviewedAt: now, createdAt: dayAgo, updatedAt: now });
    const examinationId = await ctx.db.insert("examinations", { learningProfileId, startingLevel: 0, policyVersion: "test", status: "completed", tasks: [], taskIndex: 0, questionIndex: 0, timeZone: "UTC", reviewRevision: 0, startedAt: now, updatedAt: now, completedAt: now });
    await ctx.db.patch(learningProfileId, { examinationProgress: { examinationId, level: 0, readiness: 61, evidenceReadiness: 88 } });
    const planId = await ctx.db.insert("masteryPlans", { learningProfileId, ...today, language: "it", status: "active", policyVersion: LEARNING_PLAN_POLICY_VERSION, cycle: 0, swapUsed: false, supplementalAdded: false, publishedAt: now, createdAt: now, updatedAt: now });
    const m = { learningProfileId, planId, language: "it" as const, cycle: 0 as const, title: "Activity", detail: "Try", reasonCode: "test", selectionScore: 1, createdAt: now, updatedAt: now };
    const availableId = await ctx.db.insert("masteryMissions", { ...m, ordinal: 0, activityId: "roleplay", family: "production", status: "blocked", launch: { kind: "roleplay", situation: "Bar", difficulty: "simple", pressure: "gentle", castMode: "one" } });
    const oldReadingId = await ctx.db.insert("masteryMissions", { ...m, ordinal: 1, activityId: "digest_unread", family: "input", status: "in_progress", launch: { kind: "digest", digestItemId: unreadId } });
    await ctx.db.insert("masteryMissions", { ...m, ordinal: 2, activityId: "completed-reading", family: "input", status: "completed", launch: { kind: "digest", digestItemId: unreadId }, completedAt: now });
    const retiredId = await ctx.db.insert("masteryMissions", { ...m, ordinal: 3, activityId: "digest_unread", family: "input", status: "pending", launch: { kind: "digest", digestItemId: unreadId } });
    return { importedId, labId, availableId, oldReadingId, retiredId, unreadId };
  });
  const overview = () => learner.query(planApi.getOverview, dated);
  const open = (activityId: typeof availableId) => learner.mutation(planApi.openActivity, { learningProfileId, activityId });

  expect((await overview()).stats.completedReadingCount).toBe(1);
  expect((await overview()).level).toMatchObject({ readiness: 61, assessmentReady: false });
  expect((await overview()).plan?.activities.some((a) => a.id === retiredId)).toBe(false);
  expect(await open(oldReadingId)).toEqual({ kind: "reading", readingId: unreadId });
  expect(await open(availableId)).toMatchObject({ kind: "roleplay" });
  expect(await learner.mutation(api.domains.reading.lab_interface.markRead, { id: labId })).toEqual({ markedRead: true });
  expect(await learner.mutation(api.domains.reading.lab_interface.markRead, { id: labId })).toEqual({ markedRead: false });
  await t.run(async (ctx) => { await ctx.db.patch(labId, { savedAt: now }); await ctx.db.patch(importedId, { isBookmarked: true, status: "complete" }); });
  expect((await overview()).stats.completedReadingCount).toBe(2);
  expect((await overview()).level).toMatchObject({ readiness: 61, assessmentReady: true });
  await learner.mutation(planApi.ensureToday, dated);
  expect((await t.run((ctx) => ctx.db.get(retiredId)))?.status).toBe("replaced");
  expect(await t.run((ctx) => ctx.db.get(learningProfileId))).toMatchObject({ readinessBasisVersion: UNIFIED_READING_BASIS_VERSION, examinationProgress: { readiness: 61, evidenceReadiness: 100 } });
  await t.run((ctx) => ctx.db.insert("aiUsage", { userId, date: today.localDate, kind: "roleplay_scenario", count: SAFE_COACH_POLICY.operationalAiLimits.roleplay_scenario!, updatedAt: now }));
  await expect(open(availableId)).rejects.toThrow("AI_DAILY_LIMIT_REACHED");
  expect((await overview()).plan?.activities.find((a) => a.id === availableId)).toMatchObject({ status: "blocked" });
});

it("counts a prep step when its parts finish and lets L2's exam verdict verify the Challenge", async () => {
  const { t, learner, userId, learningProfileId, start, ensureToday, todayActivities, lockIn } = await lockInFixture();
  await ensureToday();
  await start("it_grammar_basics");
  const block = await todayActivities();
  const finish = (activity: (typeof block)[number], sourceKind: "practice_session" | "guided_learning_session") =>
    t.run(async (ctx) => {
      const row = (await ctx.db.get(activity.id))!;
      await recordActivityEvidence(ctx, { userId, learningProfileId, activityId: activity.id, sourceKind, sourceId: `${sourceKind}:${activity.id}`, family: row.family, launchKind: row.launch.kind as "practice", credits: 1, occurredAt: Date.now() });
    });
  await finish(block[0]!, "practice_session");
  expect(await lockIn()).toMatchObject({ metCount: 0 });
  await finish(block[1]!, "guided_learning_session");
  expect(await lockIn()).toMatchObject({ metCount: 1, today: { parts: 2, partsDone: 2, canKeepGoing: true } });
  expect((await lockIn())?.steps.find((s) => s.current)?.stepKey).toBe("grammar_basics_plurals");

  const agreement = (await t.run((ctx) => ctx.db.query("planAgreements").unique()))!;
  await t.run((ctx) => ctx.db.patch(agreement._id, { currentStepKey: "grammar_basics_exam" }));
  vi.setSystemTime(Date.parse("2026-12-01T12:00:00Z"));
  const tomorrow = { learningProfileId };
  await learner.mutation(planApi.ensureToday, tomorrow);
  const examDay = ((await learner.query(planApi.getOverview, tomorrow)).plan?.activities ?? []).filter((i) => i.lockIn);
  expect(examDay.map(({ launchKind, minutes }) => ({ launchKind, minutes }))).toEqual([{ launchKind: "challenge_exam", minutes: 15 }]);

  const opened = await learner.mutation(planApi.openActivity, { learningProfileId, activityId: examDay[0]!.id });
  const coachSessionId = "examSessionId" in opened ? opened.examSessionId : null;
  expect(coachSessionId).not.toBeNull();
  expect(await learner.mutation(examApi.startExam, { learningProfileId, activityId: examDay[0]!.id })).toBe(coachSessionId);
  const conv = (await t.run(async (ctx) => (await ctx.db.query("chatSessions").collect()).find((r) => r.challengeExam)))!;
  expect(await t.query(internal.domains.learning_plan.challenge_exam.forPrompt, { generalConversationId: conv._id })).toMatchObject({ open: true });

  await t.run(async (ctx) => recordExamVerdict(ctx, (await ctx.db.get(conv._id))!, { decision: "not_yet", feedback: "Plurals missing." }));
  expect(await learner.query(challenges.getLockIn, tomorrow)).toMatchObject({ status: "active", today: { partsDone: 1, canKeepGoing: true } });
  await expect(learner.mutation(examApi.startExam, { learningProfileId, activityId: examDay[0]!.id })).rejects.toThrow("finished");
  await t.run(async (ctx) => recordExamVerdict(ctx, (await ctx.db.get(conv._id))!, { decision: "passed", feedback: "" }));
  expect(await t.run((ctx) => ctx.db.get(agreement._id))).toMatchObject({ status: "active" });

  await learner.mutation(challenges.keepGoingToday, tomorrow);
  const retry = ((await learner.query(planApi.getOverview, tomorrow)).plan?.activities ?? []).filter((i) => i.lockIn && i.status !== "completed");
  await learner.mutation(examApi.startExam, { learningProfileId, activityId: retry[0]!.id });
  const second = (await t.run(async (ctx) => (await ctx.db.query("chatSessions").collect()).find((r) => r.challengeExam?.planActivityId === retry[0]!.id)))!;
  await t.run((ctx) => recordExamVerdict(ctx, second, { decision: "passed", feedback: "All shown." }));
  expect(await t.run((ctx) => ctx.db.get(agreement._id))).toMatchObject({ status: "verified" });
});
