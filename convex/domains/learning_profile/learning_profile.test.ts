import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "../../_generated/api";
import { convexTestModules, createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import { localDateAt } from "../../platform/time/local_calendar";
import schema from "../../schema";
import type { Id } from "../../_generated/dataModel";

it("prevents a signed-in learner from editing another learner’s profile", async () => {
  const { t, learningProfileId } = await createTestAccount();
  const other = await seedTestAccount(t, { subject: "other" });
  await expect(other.learner.mutation(api.domains.learning_profile.interface.update, {
    learningProfileId, interests: ["food"],
  })).rejects.toThrow("Learning profile not found");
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

function freshLearner(subject = "learning-profile") {
  const t = convexTest(schema, convexTestModules);
  return {
    t,
    asUser: t.withIdentity({ tokenIdentifier: `test|${subject}`, subject, email: "learner@example.com" }),
  };
}

async function finishSetup(asUser: ReturnType<typeof freshLearner>["asUser"], learningProfileId: Id<"learningProfiles">, start: "zero" | "some" = "some") {
  await asUser.mutation(api.domains.learning_profile.interface.saveLevelCheck, { learningProfileId, start, answers: [] });
  await asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
    learningProfileId, interests: ["racing", "racing.f1"], budgetTimeZone: "UTC",
    goal: { destination: "conversation", priorities: ["speaking"], passive: [], months: 6 },
  });
}

async function setupCompletedProfile(subject = "learning-profile") {
  const fixture = freshLearner(subject);
  const created = await fixture.asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
  const learningProfileId = created!.learningProfileId;
  await finishSetup(fixture.asUser, learningProfileId);
  return { ...fixture, learningProfileId, created };
}

describe("learning profile", () => {
  it("moves a profile through setup, prepares terms before plan without readings, and repairs missing plans", async () => {
    const { t, asUser } = freshLearner("setup-lifecycle");
    const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
    expect(created).toMatchObject({ setupStatus: "pending_setup", level: null, goal: null });
    const learningProfileId = created!.learningProfileId;

    await expect(asUser.mutation(api.domains.learning_profile.interface.completeSetup, {
      learningProfileId, interests: [], budgetTimeZone: "UTC",
      goal: { destination: "conversation", priorities: [], passive: [], months: 6 },
    })).rejects.toThrow("Check your level first");
    await finishSetup(asUser, learningProfileId);
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({ setupStatus: "completed", interests: ["racing", "racing.f1"], goal: { months: 6, targetScore: 350 } });
    expect(await t.run((ctx) => ctx.db.query("learningProfilePreparations").unique())).toMatchObject({
      learningProfileId, status: "selected", requestedTermCount: 40, requestedReadingCount: 0, generatedTermCount: 0, attemptCount: 0,
    });
    await expect(t.mutation(internal.domains.learning_profile.preparation_interface.claim, { learningProfileId }))
      .resolves.toEqual({ shouldRun: false, reason: "not_started" });

    await asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId });
    const claim = await t.mutation(internal.domains.learning_profile.preparation_interface.claim, { learningProfileId });
    expect(claim).toMatchObject({ shouldRun: true, requestedTermCount: 40, requestedReadingCount: 0, attemptCount: 1 });
    if (!claim.shouldRun) throw new Error("Expected preparation claim");

    expect(await t.mutation(internal.domains.learning_profile.preparation_interface.completeTerms, {
      learningProfileId, attemptCount: claim.attemptCount, terms: preparedTerms(40),
    })).toBe(40);
    expect(await t.run((ctx) => ctx.db.query("terms").collect())).toHaveLength(40);
    await expect(asUser.query(api.domains.learning_profile.preparation_interface.get, { learningProfileId }))
      .resolves.toMatchObject({ status: "preparing_plan", readings: [] });

    await t.run(async (ctx) => {
      const prep = (await ctx.db.query("learningProfilePreparations").unique())!;
      await ctx.db.patch(prep._id, { status: "ready", generatedTermCount: 40, generatedReadingCount: 0 });
    });
    await asUser.mutation(api.domains.learning_profile.preparation_interface.ensure, { learningProfileId });
    expect((await t.run((ctx) => ctx.db.query("learningProfilePreparations").unique()))?.status).toBe("pending");
  });

  it("fences exhausted-preparation retries by owner and attempt count without duplicating terms", async () => {
    const { t, asUser, learningProfileId } = await setupCompletedProfile("retry-fencing");
    const prepApi = api.domains.learning_profile.preparation_interface;
    const prepInternal = internal.domains.learning_profile.preparation_interface;
    await asUser.mutation(prepApi.ensure, { learningProfileId });
    const first = await t.mutation(prepInternal.claim, { learningProfileId });
    if (!first.shouldRun) throw new Error("Expected initial preparation claim");
    await t.mutation(prepInternal.completeTerms, {
      learningProfileId, attemptCount: first.attemptCount, terms: preparedTerms(first.requestedTermCount),
    });
    await t.run(async (ctx) => {
      const prep = (await ctx.db.query("learningProfilePreparations").unique())!;
      await ctx.db.patch(prep._id, { status: "failed", attemptCount: 3, error: "Temporary failure" });
    });

    await expect(asUser.mutation(prepApi.ensure, { learningProfileId })).resolves.toBe(false);
    const outsider = t.withIdentity({ tokenIdentifier: "test|someone-else", subject: "someone-else" });
    await expect(outsider.mutation(prepApi.ensure, { learningProfileId, retry: true })).rejects.toThrow();
    await expect(outsider.mutation(api.domains.learning_profile.interface.update, { learningProfileId, interests: [] })).rejects.toThrow();
    await expect(asUser.mutation(prepApi.ensure, { learningProfileId, retry: true })).resolves.toBe(true);
    await expect(asUser.mutation(prepApi.ensure, { learningProfileId, retry: true })).resolves.toBe(false);

    const retry = await t.mutation(prepInternal.claim, { learningProfileId });
    expect(retry).toMatchObject({ shouldRun: true, attemptCount: 4, termsPrepared: true });
    if (!retry.shouldRun) throw new Error("Expected manual retry claim");
    await expect(t.mutation(prepInternal.fail, { learningProfileId, attemptCount: 3, error: "Stale failure" })).resolves.toBe(false);
    await t.mutation(prepInternal.completeTerms, { learningProfileId, attemptCount: retry.attemptCount, terms: [] });
    expect(await t.run((ctx) => ctx.db.query("learningProfilePreparations").unique())).toMatchObject({ status: "preparing_plan", attemptCount: 4, attemptLimit: 6 });
    expect(await t.run((ctx) => ctx.db.query("terms").collect())).toHaveLength(first.requestedTermCount);
  });

  it("starts from zero, then measures again and moves the goal without moving its date", async () => {
    const { asUser } = freshLearner("starting-zero");
    const created = await asUser.mutation(api.domains.learning_profile.interface.create, { learningLanguage: "it" });
    const learningProfileId = created!.learningProfileId;

    await finishSetup(asUser, learningProfileId, "zero");
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({ setupStatus: "completed", proficiencyLevel: 0 });

    await expect(asUser.query(api.domains.learning_plan.today_interface.get, {
      learningProfileId,
    })).resolves.toMatchObject({ learningPlan: { level: { currentLevel: 0, nextLevel: 1 }, languageBattery: expect.any(Number) } });

    await asUser.mutation(api.domains.learning_profile.interface.saveLevelCheck, { learningProfileId, start: "some", answers: [] });
    const before = (await asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))!;
    expect(before.proficiencyLevel).toBe(2);
    await asUser.mutation(api.domains.learning_profile.interface.update, {
      learningProfileId, goal: { destination: "conversation", priorities: ["reading"], passive: ["shows"], months: 6 },
    });
    await expect(asUser.query(api.domains.learning_profile.interface.get, { learningProfileId }))
      .resolves.toMatchObject({ goal: { ...before.goal, priorities: ["reading"], passive: ["shows"] } });
  });

  it("keeps the welcome gate required until the learner completes it", async () => {
    const { t, learner, learningProfileId } = await createTestAccount({ subject: "welcome-gate", proficiency: 5 });
    await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, language: "it", localDate: localDateAt(now, "UTC"), timeZone: "UTC",
        status: "active", policyVersion: "learning_plan_v1", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now, updatedAt: now,
      });
      await ctx.db.insert("learningProfilePreparations", {
        learningProfileId, status: "ready", requestedTermCount: 40, requestedReadingCount: 0,
        generatedTermCount: 40, generatedReadingCount: 0, attemptCount: 1, learningPlanId: planId,
        completedAt: now, createdAt: now, updatedAt: now,
      });
    });

    const gate = () => learner.query(api.domains.learning_profile.preparation_interface.getGate, { learningProfileId });
    expect(await gate()).toMatchObject({ status: "ready", welcomeCompleted: false });
    await learner.mutation(api.domains.learning_profile.preparation_interface.completeWelcome, { learningProfileId });
    expect(await gate()).toMatchObject({ status: "ready", welcomeCompleted: true });
  });

  it("refreshes only pending Activities in an older same-day Learning Plan", async () => {
    const { t, learner, learningProfileId } = await createTestAccount({ subject: "plan-refresh", proficiency: 5 });
    const now = Date.now();
    const localDate = localDateAt(now, "UTC");
    const { planId, oldActivityId, completedActivityId } = await t.run(async (ctx) => {
      await ctx.db.insert("learningProfilePreparations", {
        learningProfileId, status: "preparing_plan", requestedTermCount: 40, requestedReadingCount: 0,
        generatedTermCount: 40, generatedReadingCount: 0, attemptCount: 1, startedAt: now, createdAt: now, updatedAt: now,
      });
      const oldReadingId = await ctx.db.insert("digestItems", {
        learningProfileId, title: "Old reading", topic: "old", paragraphs: [], wordCount: 0, estimatedReadTime: 0,
        status: "unread", readProgress: 0, currentSentenceIndex: 0, isBookmarked: false, isDeleted: false,
        generatedForDate: localDate, lastReadAt: null, completedAt: null, createdAt: now - 2_000,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, language: "it", localDate, timeZone: "UTC", status: "active",
        policyVersion: "learning_plan_v1", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now - 1_000, updatedAt: now - 1_000,
      });
      const base = { planId, learningProfileId, language: "it" as const, cycle: 0 as const, availability: "anytime" as const, selectionScore: 1, createdAt: now - 1_000 };
      const oldActivityId = await ctx.db.insert("masteryMissions", {
        ...base, ordinal: 0, activityId: "digest_unread", family: "input", title: "Old", detail: "Old", reasonCode: "digest_waiting",
        status: "pending", launch: { kind: "digest", digestItemId: oldReadingId }, updatedAt: now - 1_000,
      });
      const completedActivityId = await ctx.db.insert("masteryMissions", {
        ...base, ordinal: 1, activityId: "practice_review", family: "retrieval", title: "Review", detail: "Done", reasonCode: "review_due",
        status: "completed", launch: { kind: "practice", mode: "smart", size: 5, sessionPurpose: "review" }, completedAt: now - 500, updatedAt: now - 500,
      });
      return { planId, oldActivityId, completedActivityId };
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await t.mutation(internal.domains.learning_plan.interface.ensureForPreparation, { learningProfileId });
    }
    const activities = await t.run((ctx) => ctx.db.query("masteryMissions").withIndex("by_planId_and_ordinal", (q) => q.eq("planId", planId)).collect());
    expect(activities.find((a) => a._id === oldActivityId)?.status).toBe("replaced");
    expect(activities.find((a) => a._id === completedActivityId)?.status).toBe("completed");
    const live = activities.filter((a) => a.status !== "replaced");
    expect(new Set(live.map((a) => a.ordinal)).size).toBe(live.length);
    expect(live.some((a) => a.activityId === "digest_unread")).toBe(false);
    await expect(learner.query(api.domains.learning_plan.interface.getOverview, { learningProfileId }))
      .resolves.toMatchObject({ plan: { totalCount: live.length } });
  });
});
