import { describe, expect, it } from "vitest";
import { api } from "../../_generated/api";
import type { Doc } from "../../_generated/dataModel";
import { createTestAccount, type TestConvex, testGoal } from "../../platform/testing/account.fixture";
import { recordActivityEvidence } from "./activity_evidence";
import { collectLearningPlanState } from "./evidence";
import { learningPlanOverview } from "./overview";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

const NOW = Date.UTC(2026, 7, 16, 12);
const LOCAL_DATE = "2026-08-16";

async function seedPlanActivity(
  t: TestConvex,
  learningProfileId: Doc<"learningProfiles">["_id"],
  planPatch: Partial<Doc<"masteryPlans">>,
  activity: Omit<Doc<"masteryMissions">, "_id" | "_creationTime" | "planId" | "learningProfileId" | "language" | "ordinal" | "cycle" | "selectionScore" | "createdAt" | "updatedAt">,
) {
  return t.run(async (ctx) => {
    const planId = await ctx.db.insert("masteryPlans", {
      learningProfileId, language: "it", localDate: LOCAL_DATE, timeZone: "UTC", status: "active",
      policyVersion: LEARNING_PLAN_POLICY_VERSION, cycle: 0, swapUsed: false, supplementalAdded: false,
      publishedAt: NOW, createdAt: NOW, updatedAt: NOW, ...planPatch,
    });
    const activityId = await ctx.db.insert("masteryMissions", {
      planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, selectionScore: 1,
      createdAt: NOW, updatedAt: NOW, ...activity,
    });
    return { planId, activityId };
  });
}

describe("Activity Evidence and Learning Plan lifecycle", () => {
  it("reconciles compatible work, remains idempotent, and preserves unmatched credit", async () => {
    const { t, userId, learningProfileId } = await createTestAccount({ subject: "activity-evidence", now: NOW });
    const { activityId } = await seedPlanActivity(t, learningProfileId, {}, {
      activityId: "describe_scene_daily_life", family: "production", title: "Describe a scene",
      detail: "Describe what is happening.", reasonCode: "production_gap", status: "pending",
      launch: { kind: "scene_description", topic: "daily life", difficulty: "simple", complexity: "focused" },
      availability: "coach_window", slotKey: "capability:production:0", slotKind: "capability",
    });

    await t.run(async (ctx) => {
      const base = { userId, learningProfileId, family: "production" as const, credits: 4, occurredAt: NOW };
      await recordActivityEvidence(ctx, { ...base, sourceKind: "roleplay_session", sourceId: "roleplay-1", launchKind: "roleplay" });
      await recordActivityEvidence(ctx, { ...base, sourceKind: "scene_description_session", sourceId: "roleplay-1", launchKind: "scene_description" });
      await recordActivityEvidence(ctx, { ...base, sourceKind: "roleplay_session", sourceId: "roleplay-1", launchKind: "roleplay" });
      await recordActivityEvidence(ctx, { ...base, sourceKind: "scene_description_session", sourceId: "scene-2", launchKind: "scene_description" });
    });

    const result = await t.run(async (ctx) => ({
      activity: await ctx.db.get(activityId),
      evidence: await ctx.db.query("activityEvidence").collect(),
      overview: await learningPlanOverview(ctx, { userId, learningProfileId, localDate: LOCAL_DATE, timeZone: "UTC", now: NOW }),
    }));
    expect(result.evidence).toHaveLength(2);
    expect(result.activity).toMatchObject({ status: "completed", fulfillmentAttribution: "reconciled", fulfillmentLaunchKind: "roleplay" });
    expect(result.overview.plan?.activities[0]).toMatchObject({ title: "Roleplay", status: "completed" });
    expect(result.overview.plan?.alsoCompleted).toEqual([expect.objectContaining({ title: "Scene Description" })]);
  });

  it("keeps the newest evidence when the recent-history bound is reached", async () => {
    const { t, userId, learningProfileId } = await createTestAccount({ subject: "bounded-evidence", now: NOW });
    const firstOccurredAt = NOW - 100_000;
    await t.run(async (ctx) => {
      for (let index = 0; index < 501; index += 1) {
        const occurredAt = firstOccurredAt + index * 100;
        await ctx.db.insert("activityEvidence", {
          learningProfileId, language: "it", localDate: LOCAL_DATE, timeZone: "UTC", family: "production",
          launchKind: "roleplay", sourceKind: "roleplay_session", sourceId: `roleplay-${index}`,
          credits: 4, occurredAt, attribution: "unplanned", createdAt: occurredAt,
        });
      }
    });
    const state = await t.run((ctx) => collectLearningPlanState(ctx, { userId, learningProfileId, localDate: LOCAL_DATE, timeZone: "UTC", now: NOW }));
    expect(state.lastMeaningfulActivityAt).toBe(firstOccurredAt + 500 * 100);
  });

  it("keeps voluntary open conversation separate from today's suggestions", async () => {
    const { t, userId, learningProfileId } = await createTestAccount({ subject: "voluntary-speaking", now: NOW });
    const { activityId } = await seedPlanActivity(t, learningProfileId, {}, {
      activityId: "suggested_roleplay", family: "production", title: "Roleplay at a café",
      detail: "Order and pay.", reasonCode: "production_gap", status: "pending",
      launch: { kind: "roleplay", situation: "At a café", pressure: "gentle", castMode: "one", difficulty: "simple" },
    });

    await t.run((ctx) => recordActivityEvidence(ctx, {
      userId, learningProfileId, sourceKind: "speaking_session", sourceId: "open-speaking-1",
      family: "production", launchKind: "speaking", credits: 1.5, occurredAt: NOW, allowPlanReconciliation: false,
    }));
    const result = await t.run(async (ctx) => ({
      activity: await ctx.db.get(activityId),
      evidence: await ctx.db.query("activityEvidence").unique(),
      overview: await learningPlanOverview(ctx, { userId, learningProfileId, localDate: LOCAL_DATE, timeZone: "UTC", now: NOW }),
    }));
    expect(result.activity?.status).toBe("pending");
    expect(result.evidence).toMatchObject({ attribution: "unplanned", credits: 1.5 });
    expect(result.overview.plan?.alsoCompleted).toEqual([expect.objectContaining({ title: "Speak with L2", detail: "Open conversation" })]);
  });

  it("records voluntary Term capture, validates exposure logging, and removes deleted exposure credit", async () => {
    const { t, learner, learningProfileId } = await createTestAccount({
      subject: "activity-sources", profilePatch: { goal: { ...testGoal(200), passive: ["shows"] } },
    });
    await learner.mutation(api.domains.vocabulary.interface.create, {
      learningProfileId, term: "magari", meanings: [{ translation: "perhaps", examples: [] }], status: 0,
    });
    await learner.mutation(api.domains.vocabulary.interface.addOrAppendMeaning, {
      learningProfileId, term: "figurati", meaning: { translation: "don’t mention it", examples: [] },
    });
    await expect(learner.mutation(api.domains.learning_plan.exposure_interface.log, {
      learningProfileId, durationMinutes: 15, comprehensionLevel: 2,
      attentionMode: "background", source: "podcast", subtitleMode: "interface_language", topics: [],
    })).rejects.toThrow("Subtitles can only be recorded for film or TV");

    await learner.mutation(api.domains.learning_plan.exposure_interface.log, {
      learningProfileId, durationMinutes: 20, attentionMode: "focused", topics: [],
    });
    const entryId = await learner.mutation(api.domains.learning_plan.exposure_interface.log, {
      learningProfileId, durationMinutes: 20, comprehensionLevel: 2,
      attentionMode: "casual", source: "film_tv", subtitleMode: "learning_language", topics: ["Everyday life"],
    });
    expect((await t.run((ctx) => ctx.db.query("activityEvidence").collect())).map((item) => item.sourceKind).sort())
      .toEqual(["exposure_entry", "term", "term"]);

    await learner.mutation(api.domains.learning_plan.exposure_interface.remove, { learningProfileId, entryId });
    const after = await t.run(async (ctx) => ({
      evidence: await ctx.db.query("activityEvidence").collect(),
      exposure: await ctx.db.get(entryId),
    }));
    expect(after.exposure).toBeNull();
    expect(after.evidence.map((item) => item.sourceKind)).toEqual(["term", "term"]);
  });

  it("publishes an existing completed day without regenerating it", async () => {
    const { t, learner, learningProfileId } = await createTestAccount();
    const localDate = new Date().toISOString().slice(0, 10);
    const completedAt = Date.now() - 1_000;
    const { planId, activityId } = await seedPlanActivity(t, learningProfileId, {
      localDate, status: "completed", policyVersion: "learning_plan_v4", publishedAt: undefined,
      baseCompletedAt: completedAt, completedAt, createdAt: completedAt - 1_000, updatedAt: completedAt,
    }, {
      activityId: "legacy-practice", family: "retrieval", title: "Completed practice", detail: "Done",
      reasonCode: "legacy", status: "completed", availability: "anytime", completedAt,
      launch: { kind: "practice", mode: "smart", size: 5, sessionPurpose: "Review vocabulary" },
    });

    const profileArgs = { learningProfileId };
    expect((await learner.query(api.domains.learning_plan.interface.getOverview, profileArgs)).plan?.needsPublish).toBe(true);
    await learner.mutation(api.domains.learning_plan.interface.ensureToday, profileArgs);

    const result = await t.run(async (ctx) => ({
      plan: await ctx.db.get(planId),
      activities: await ctx.db.query("masteryMissions").collect(),
    }));
    expect(result.plan).toMatchObject({ status: "completed", policyVersion: "learning_plan_v4", completedAt, publishedAt: expect.any(Number) });
    expect(result.activities).toMatchObject([{ _id: activityId, status: "completed" }]);
  });

  it("refuses to replace a capability slot with a different family", async () => {
    const { t, learner, learningProfileId } = await createTestAccount();
    const localDate = new Date().toISOString().slice(0, 10);
    await t.run((ctx) => ctx.db.insert("learningActions", {
      learningProfileId, language: "it", canonicalIssue: "agreement", title: "Repair agreement",
      detail: "Use agreement consistently.", occurrenceCount: 3, lastSeenAt: NOW, createdAt: NOW, updatedAt: NOW,
    }));
    const { activityId } = await seedPlanActivity(t, learningProfileId, { localDate }, {
      activityId: "repair_recurring_issue", family: "repair", title: "Repair agreement", detail: "Use it independently.",
      reasonCode: "recurring_issue", status: "pending", availability: "coach_window", slotKey: "capability:repair:0", slotKind: "capability",
      launch: {
        kind: "guided_learning", difficulty: "adaptive",
        target: { id: "recurring:agreement", categoryId: "communication", label: "Repair agreement", outcome: "Use agreement consistently.", strategy: "communication" },
      },
    });

    const overview = await learner.query(api.domains.learning_plan.interface.getOverview, { learningProfileId });
    expect(overview.plan?.activities[0]?.swappable).toBe(false);
    await expect(learner.mutation(api.domains.learning_plan.interface.swapActivity, { learningProfileId, activityId }))
      .rejects.toThrow("No suitable repair replacement is available");
    expect(await t.run((ctx) => ctx.db.query("masteryMissions").collect()))
      .toMatchObject([{ _id: activityId, family: "repair", slotKey: "capability:repair:0", status: "pending" }]);
  });
});
