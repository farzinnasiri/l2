import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../../schema";
import { recordActivityEvidence } from "./activity_evidence";
import { learningPlanOverview } from "./overview";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";
import { collectLearningPlanState } from "./evidence";

const modules = import.meta.glob("/convex/**/*.*s");
const NOW = Date.UTC(2026, 7, 16, 12);
const LOCAL_DATE = "2026-08-16";

describe("Activity Evidence", () => {
  it("reconciles compatible work, remains idempotent, and preserves unmatched credit", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        role: "learner",
        tokenIdentifier: "test|activity-evidence",
        clerkUserId: "activity-evidence",
        createdAt: NOW,
        updatedAt: NOW,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        proficiency: 2,
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
        createdAt: NOW,
        updatedAt: NOW,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: LOCAL_DATE,
        timeZone: "UTC",
        status: "active",
        policyVersion: LEARNING_PLAN_POLICY_VERSION,
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        publishedAt: NOW,
        createdAt: NOW,
        updatedAt: NOW,
      });
      const productionActivityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "describe_scene_daily_life",
        family: "production",
        title: "Describe a scene",
        detail: "Describe what is happening.",
        reasonCode: "production_gap",
        status: "pending",
        launch: {
          kind: "scene_description",
          topic: "daily life",
          difficulty: "simple",
          complexity: "focused",
        },
        availability: "coach_window",
        slotKey: "capability:production:0",
        slotKind: "capability",
        selectionScore: 1,
        createdAt: NOW,
        updatedAt: NOW,
      });
      return { userId, learningProfileId, planId, productionActivityId };
    });

    await t.run(async (ctx) => {
      await recordActivityEvidence(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        sourceKind: "roleplay_session",
        sourceId: "roleplay-1",
        family: "production",
        launchKind: "roleplay",
        credits: 4,
        occurredAt: NOW,
      });
      await recordActivityEvidence(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        sourceKind: "scene_description_session",
        sourceId: "roleplay-1",
        family: "production",
        launchKind: "scene_description",
        credits: 4,
        occurredAt: NOW,
      });
      await recordActivityEvidence(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        sourceKind: "roleplay_session",
        sourceId: "roleplay-1",
        family: "production",
        launchKind: "roleplay",
        credits: 4,
        occurredAt: NOW,
      });
      await recordActivityEvidence(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        sourceKind: "scene_description_session",
        sourceId: "scene-2",
        family: "production",
        launchKind: "scene_description",
        credits: 4,
        occurredAt: NOW,
      });
    });

    const result = await t.run(async (ctx) => {
      const overview = await learningPlanOverview(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        localDate: LOCAL_DATE,
        timeZone: "UTC",
        now: NOW,
      });
      return {
        activity: await ctx.db.get(ids.productionActivityId),
        evidence: await ctx.db.query("activityEvidence").collect(),
        overview,
      };
    });

    expect(result.evidence).toHaveLength(2);
    expect(result.activity).toMatchObject({
      status: "completed",
      fulfillmentAttribution: "reconciled",
      fulfillmentLaunchKind: "roleplay",
    });
    expect(result.overview.plan?.activities[0]).toMatchObject({
      title: "Roleplay",
      status: "completed",
    });
    expect(result.overview.plan?.alsoCompleted).toEqual([
      expect.objectContaining({ title: "Scene Description" }),
    ]);
  });

  it("keeps the newest evidence when the recent-history bound is reached", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        role: "learner",
        tokenIdentifier: "test|bounded-evidence",
        clerkUserId: "bounded-evidence",
        createdAt: NOW,
        updatedAt: NOW,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        proficiency: 2,
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
        createdAt: NOW,
        updatedAt: NOW,
      });
      const firstOccurredAt = NOW - 100_000;
      for (let index = 0; index < 501; index += 1) {
        const occurredAt = firstOccurredAt + index * 100;
        await ctx.db.insert("activityEvidence", {
          learningProfileId,
          language: "it",
          localDate: LOCAL_DATE,
          timeZone: "UTC",
          family: "production",
          launchKind: "roleplay",
          sourceKind: "roleplay_session",
          sourceId: `roleplay-${index}`,
          credits: 4,
          occurredAt,
          attribution: "unplanned",
          createdAt: occurredAt,
        });
      }
      return {
        userId,
        learningProfileId,
        newestOccurredAt: firstOccurredAt + 500 * 100,
      };
    });

    const state = await t.run(async (ctx) => collectLearningPlanState(ctx, {
      userId: ids.userId,
      learningProfileId: ids.learningProfileId,
      localDate: LOCAL_DATE,
      timeZone: "UTC",
      now: NOW,
    }));

    expect(state.lastMeaningfulActivityAt).toBe(ids.newestOccurredAt);
  });

  it("keeps voluntary open conversation separate from today's suggestions", async () => {
    const t = convexTest(schema, modules);
    const ids = await t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", {
        role: "learner",
        tokenIdentifier: "test|voluntary-speaking",
        clerkUserId: "voluntary-speaking",
        createdAt: NOW,
        updatedAt: NOW,
      });
      const learningProfileId = await ctx.db.insert("learningProfiles", {
        userId,
        language: "it",
        setupStatus: "completed",
        proficiency: 2,
        desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
        createdAt: NOW,
        updatedAt: NOW,
      });
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: LOCAL_DATE,
        timeZone: "UTC",
        status: "active",
        policyVersion: LEARNING_PLAN_POLICY_VERSION,
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        publishedAt: NOW,
        createdAt: NOW,
        updatedAt: NOW,
      });
      const activityId = await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "suggested_roleplay",
        family: "production",
        title: "Roleplay at a café",
        detail: "Order and pay.",
        reasonCode: "production_gap",
        status: "pending",
        launch: {
          kind: "roleplay",
          situation: "At a café",
          pressure: "gentle",
          castMode: "one",
          difficulty: "simple",
        },
        selectionScore: 1,
        createdAt: NOW,
        updatedAt: NOW,
      });
      return { userId, learningProfileId, activityId };
    });

    await t.run((ctx) => recordActivityEvidence(ctx, {
      userId: ids.userId,
      learningProfileId: ids.learningProfileId,
      sourceKind: "speaking_session",
      sourceId: "open-speaking-1",
      family: "production",
      launchKind: "speaking",
      credits: 1.5,
      occurredAt: NOW,
      allowPlanReconciliation: false,
    }));

    const result = await t.run(async (ctx) => ({
      activity: await ctx.db.get(ids.activityId),
      evidence: await ctx.db.query("activityEvidence").unique(),
      overview: await learningPlanOverview(ctx, {
        userId: ids.userId,
        learningProfileId: ids.learningProfileId,
        localDate: LOCAL_DATE,
        timeZone: "UTC",
        now: NOW,
      }),
    }));

    expect(result.activity?.status).toBe("pending");
    expect(result.evidence).toMatchObject({ attribution: "unplanned", credits: 1.5 });
    expect(result.overview.plan?.alsoCompleted).toEqual([
      expect.objectContaining({ title: "Speak with L2", detail: "Open conversation" }),
    ]);
  });
});
