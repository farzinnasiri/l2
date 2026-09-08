/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

const modules = import.meta.glob("/convex/**/*.*s");

async function learningPlanAccount() {
  const t = convexTest(schema, modules);
  const identity = {
    subject: "learning-plan-test",
    tokenIdentifier: "test|learning-plan",
  };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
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
      setupStatus: "completed",
      proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      createdAt: now,
      updatedAt: now,
    });
    const coachPolicyId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: "base",
      version: 1,
      status: "active",
      settings: SAFE_COACH_POLICY,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachPolicyHeads", {
      policyKey: "base",
      activeDefinitionId: coachPolicyId,
      version: 1,
      updatedAt: now,
    });
    const accessPlanId = await ctx.db.insert("accessPlanDefinitions", {
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("accessPlanHeads", {
      planKey: "base",
      activeDefinitionId: accessPlanId,
      version: 1,
      updatedAt: now,
    });
    await ctx.db.insert("userPlanAssignments", {
      userId,
      planKey: "base",
      source: "default",
      assignedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachEntitlements", {
      userId,
      planKey: "base",
      planDefinitionId: accessPlanId,
      planVersion: 1,
      policyKey: "base",
      source: "default",
      sourceDefinitionId: coachPolicyId,
      sourceVersion: 1,
      effectivePolicy: SAFE_COACH_POLICY,
      accessMode: "unrestricted",
      cacheUpdatedAt: now,
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return { t, learner: t.withIdentity(identity), ...ids };
}

describe("Learning Plan lifecycle", () => {
  it("publishes an existing completed day without regenerating it", async () => {
    const { t, learner, learningProfileId } = await learningPlanAccount();
    const localDate = new Date().toISOString().slice(0, 10);
    const seeded = await t.run(async (ctx) => {
      const now = Date.now();
      const completedAt = now - 1_000;
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate,
        timeZone: "UTC",
        status: "completed",
        policyVersion: "learning_plan_v4",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        baseCompletedAt: completedAt,
        completedAt,
        createdAt: now - 2_000,
        updatedAt: completedAt,
      });
      const activityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "legacy-practice",
        family: "retrieval",
        title: "Completed practice",
        detail: "Already completed",
        reasonCode: "legacy",
        status: "completed",
        launch: {
          kind: "practice",
          mode: "smart",
          size: 5,
          sessionPurpose: "Review vocabulary",
        },
        availability: "anytime",
        selectionScore: 1,
        completedAt,
        createdAt: now - 2_000,
        updatedAt: completedAt,
      });
      return { planId, activityId, completedAt };
    });

    const before = await learner.query(api.domains.learning_plan.interface.getOverview, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });
    expect(before.plan?.needsPublish).toBe(true);

    await learner.mutation(api.domains.learning_plan.interface.ensureToday, {
      learningProfileId,
      localDate,
      timeZone: "UTC",
    });

    const result = await t.run(async (ctx) => ({
      plan: await ctx.db.get(seeded.planId),
      activities: await ctx.db.query("masteryMissions").collect(),
    }));
    expect(result.plan).toMatchObject({
      status: "completed",
      policyVersion: "learning_plan_v4",
      completedAt: seeded.completedAt,
      publishedAt: expect.any(Number),
    });
    expect(result.activities).toHaveLength(1);
    expect(result.activities[0]).toMatchObject({
      _id: seeded.activityId,
      status: "completed",
    });
  });

  it("does not replace a capability slot with a different family", async () => {
    const { t, learner, learningProfileId } = await learningPlanAccount();
    const activityId = await t.run(async (ctx) => {
      const now = Date.now();
      const localDate = new Date(now).toISOString().slice(0, 10);
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate,
        timeZone: "UTC",
        status: "active",
        policyVersion: LEARNING_PLAN_POLICY_VERSION,
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("learningActions", {
        learningProfileId,
        language: "it",
        canonicalIssue: "agreement",
        title: "Repair agreement",
        detail: "Use agreement consistently.",
        occurrenceCount: 3,
        lastSeenAt: now,
        createdAt: now,
        updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "repair_recurring_issue",
        family: "repair",
        title: "Repair agreement",
        detail: "Use it independently.",
        reasonCode: "recurring_issue",
        status: "pending",
        launch: {
          kind: "guided_learning",
          target: {
            id: "recurring:agreement",
            categoryId: "communication",
            label: "Repair agreement",
            outcome: "Use agreement consistently.",
            strategy: "communication",
          },
          difficulty: "adaptive",
        },
        availability: "coach_window",
        slotKey: "capability:repair:0",
        slotKind: "capability",
        selectionScore: 1,
        createdAt: now,
        updatedAt: now,
      });
    });

    const overview = await learner.query(api.domains.learning_plan.interface.getOverview, {
      learningProfileId,
      localDate: new Date().toISOString().slice(0, 10),
      timeZone: "UTC",
    });
    expect(overview.plan?.activities[0]?.swappable).toBe(false);

    await expect(learner.mutation(api.domains.learning_plan.interface.swapActivity, {
      learningProfileId,
      activityId,
    })).rejects.toThrow("No suitable repair replacement is available");

    const activities = await t.run(async (ctx) =>
      ctx.db.query("masteryMissions").collect()
    );
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({
      _id: activityId,
      family: "repair",
      slotKey: "capability:repair:0",
      status: "pending",
    });
  });
});
