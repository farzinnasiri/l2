import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { liveLearningPlanActivities } from "./activities";
import { EVERYDAY_1000_ACTIVITY_ID } from "./activity_identity";
import { localDateAt } from "../../platform/time/local_calendar";
import { reconcileLearningPlanStatus } from "./plan_status";
import {
  EVERYDAY_JOURNEY_POLICY,
  everydayBand,
} from "../../../src/domains/vocabulary/everyday-journey";

export { EVERYDAY_1000_ACTIVITY_ID } from "./activity_identity";

export async function ensureEverydayJourneyActivity(
  ctx: MutationCtx,
  plan: Doc<"masteryPlans">,
) {
  const journey = await ctx.db
    .query("everydayTermJourneys")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", plan.learningProfileId),
    )
    .unique();
  if (!journey || journey.status === "complete") return null;

  const activities = await liveLearningPlanActivities(ctx, plan._id);
  const existing = activities.find(
    (activity) => activity.activityId === EVERYDAY_1000_ACTIVITY_ID,
  );
  if (existing) return existing._id;

  const now = Date.now();
  const completed = journey.lastStepCompletedOn === plan.localDate;
  const activityId = await ctx.db.insert("masteryMissions", {
    planId: plan._id,
    learningProfileId: plan.learningProfileId,
    language: plan.language,
    ordinal: activities.reduce(
      (next, activity) => Math.max(next, activity.ordinal + 1),
      0,
    ),
    cycle: 0,
    activityId: EVERYDAY_1000_ACTIVITY_ID,
    family: "retrieval",
    title: `Everyday 1000 · ${EVERYDAY_JOURNEY_POLICY.termsPerStep} new terms`,
    detail: `${everydayBand(journey.activePriority).label} · Step ${journey.activeStep} of ${EVERYDAY_JOURNEY_POLICY.stepsPerPriority}`,
    reasonCode: "everyday_1000_journey",
    status: completed ? "completed" : "pending",
    launch: {
      kind: "practice",
      mode: "smart",
      scope: "everyday_1000",
      size: EVERYDAY_JOURNEY_POLICY.termsPerStep,
      sessionPurpose: "Continue the Everyday 1000 Journey",
    },
    availability: "anytime",
    slotKey: "fixed:everyday_1000",
    slotKind: "fixed_commitment",
    selectionScore: 0,
    ...(completed ? {
      sourceId: String(journey._id),
      completedAt: now,
    } : {}),
    createdAt: now,
    updatedAt: now,
  });

  if (!completed) {
    await ctx.db.patch(plan._id, {
      status: "active",
      baseCompletedAt: undefined,
      completedAt: undefined,
      updatedAt: now,
    });
  }
  return activityId;
}

export async function ensureEverydayJourneyActivityForDate(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
) {
  const plan = await ctx.db
    .query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate),
    )
    .unique();
  return plan ? await ensureEverydayJourneyActivity(ctx, plan) : null;
}

export async function everydayJourneyActivityForDate(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
) {
  const plan = await ctx.db
    .query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate),
    )
    .unique();
  if (!plan) return null;
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  return activities.find(
    (activity) => activity.activityId === EVERYDAY_1000_ACTIVITY_ID,
  ) ?? null;
}

export async function completeCurrentEverydayJourneyActivity(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    sourceId: string;
  },
) {
  const now = Date.now();
  const recentPlans = await ctx.db
    .query("masteryPlans")
    .withIndex("by_learningProfileId_and_createdAt", (q) =>
      q.eq("learningProfileId", input.learningProfileId),
    )
    .order("desc")
    .take(8);
  const plan = recentPlans.find(
    (candidate) => candidate.localDate === localDateAt(now, candidate.timeZone),
  );
  if (!plan) return;
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  const activity = activities.find(
    (candidate) => candidate.activityId === EVERYDAY_1000_ACTIVITY_ID,
  );
  if (!activity || activity.status === "completed") return;
  await ctx.db.patch(activity._id, {
    status: "completed",
    sourceId: input.sourceId,
    completedAt: now,
    updatedAt: now,
  });
  await reconcileLearningPlanStatus(ctx, plan._id, now);
}
