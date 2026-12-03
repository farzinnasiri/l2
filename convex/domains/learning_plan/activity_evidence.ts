import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import { emitSuccess } from "../../platform/observability/wide_events";
import { liveLearningPlanActivities } from "./activities";
import {
  EVERYDAY_1000_ACTIVITY_ID,
  evidenceLaunchKind,
  type ActivityEvidenceLaunchKind,
  type ActivityEvidenceSourceKind,
} from "./activity_identity";
import { localDateAt } from "../../platform/time/local_calendar";
import { reconcileLearningPlanStatus } from "./plan_status";
import { recordPreferenceSignal } from "./preferences";
import { invalidateCoachBrief } from "../coaching/briefs";
import { isLockInActivity } from "../../../src/domains/challenges/lock-in";
import { recordLockInPartDone } from "./lock_in";

type EvidenceAttribution = Doc<"activityEvidence">["attribution"];

function isOpen(activity: Doc<"masteryMissions">) {
  return activity.status === "pending" || activity.status === "in_progress";
}

function isFixedCommitment(activity: Doc<"masteryMissions">) {
  return activity.slotKind === "fixed_commitment"
    || activity.activityId === EVERYDAY_1000_ACTIVITY_ID;
}

async function planForEvidence(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    occurredAt: number;
    explicitActivity?: Doc<"masteryMissions"> | null;
  },
) {
  if (input.explicitActivity) return await ctx.db.get(input.explicitActivity.planId);
  const plans = await ctx.db
    .query("masteryPlans")
    .withIndex("by_learningProfileId_and_createdAt", (q) =>
      q.eq("learningProfileId", input.learningProfileId),
    )
    .order("desc")
    .take(8);
  return plans.find(
    (plan) => plan.localDate === localDateAt(input.occurredAt, plan.timeZone),
  ) ?? null;
}

async function linkedActivity(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    activityId?: Id<"masteryMissions">;
    family: ActivityFamily;
    launchKind: ActivityEvidenceLaunchKind;
  },
) {
  if (!input.activityId) return null;
  const activity = await ctx.db.get(input.activityId);
  if (
    !activity
    || activity.learningProfileId !== input.learningProfileId
    || activity.status === "replaced"
    || activity.family !== input.family
    || evidenceLaunchKind(activity.launch) !== input.launchKind
  ) return null;
  return activity;
}

function compatibleActivity(
  activities: Doc<"masteryMissions">[],
  input: { family: ActivityFamily; launchKind: ActivityEvidenceLaunchKind },
) {
  const open = activities.filter((activity) => isOpen(activity) && !isFixedCommitment(activity));
  return open.find(
    (activity) => activity.family === input.family && evidenceLaunchKind(activity.launch) === input.launchKind,
  ) ?? open.find((activity) => activity.family === input.family) ?? null;
}

export async function recordActivityEvidence(
  ctx: MutationCtx,
  input: {
    userId: Id<"users">;
    learningProfileId: Id<"learningProfiles">;
    activityId?: Id<"masteryMissions">;
    sourceKind: ActivityEvidenceSourceKind;
    sourceId: string;
    family: ActivityFamily;
    launchKind: ActivityEvidenceLaunchKind;
    credits: number;
    occurredAt: number;
    allowPlanReconciliation?: boolean;
    timeZone?: string;
  },
) {
  const existing = await ctx.db
    .query("activityEvidence")
    .withIndex("by_learningProfileId_and_sourceId", (q) =>
      q.eq("learningProfileId", input.learningProfileId).eq("sourceId", input.sourceId),
    )
    .unique();
  if (existing) return existing;

  const profile = await ctx.db.get(input.learningProfileId);
  if (!profile || profile.userId !== input.userId) return null;
  const explicitActivity = await linkedActivity(ctx, input);
  const plan = await planForEvidence(ctx, {
    learningProfileId: input.learningProfileId,
    occurredAt: input.occurredAt,
    explicitActivity,
  });
  const activities = plan ? await liveLearningPlanActivities(ctx, plan._id) : [];
  const activity = explicitActivity
    ?? (input.allowPlanReconciliation === false
      ? null
      : compatibleActivity(activities, input));
  const attribution: EvidenceAttribution = explicitActivity
    ? "explicit"
    : activity
      ? "reconciled"
      : "unplanned";
  const timeZone = input.timeZone ?? plan?.timeZone
    ?? (await ctx.db.query("coachSchedules")
      .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", input.learningProfileId))
      .unique())?.timeZone
    ?? "UTC";
  const now = Date.now();
  const evidenceId = await ctx.db.insert("activityEvidence", {
    learningProfileId: input.learningProfileId,
    language: profile.language,
    localDate: localDateAt(input.occurredAt, timeZone),
    timeZone,
    family: input.family,
    launchKind: input.launchKind,
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    credits: input.credits,
    occurredAt: input.occurredAt,
    planId: plan?._id,
    planActivityId: activity?._id,
    slotKey: activity?.slotKey,
    attribution,
    createdAt: now,
  });

  if (activity && activity.status !== "completed") {
    await ctx.db.patch(activity._id, {
      status: "completed",
      sourceId: input.sourceId,
      fulfillmentEvidenceId: evidenceId,
      fulfillmentAttribution: attribution,
      fulfillmentLaunchKind: input.launchKind,
      completedAt: input.occurredAt,
      updatedAt: now,
    });
    await reconcileLearningPlanStatus(ctx, activity.planId, now);
    if (isLockInActivity(activity.activityId)) await recordLockInPartDone(ctx, activity, now);
  } else if (activity && !activity.fulfillmentEvidenceId) {
    await ctx.db.patch(activity._id, {
      sourceId: input.sourceId,
      fulfillmentEvidenceId: evidenceId,
      fulfillmentAttribution: attribution,
      fulfillmentLaunchKind: input.launchKind,
      updatedAt: now,
    });
  }
  await recordPreferenceSignal(ctx, {
    learningProfileId: input.learningProfileId,
    family: input.family,
    launchKind: input.launchKind,
    signal: attribution === "explicit" ? "completed" : "voluntary_completed",
    now,
  });
  await invalidateCoachBrief(ctx, input.learningProfileId, now);
  await emitSuccess(ctx, "learning_activity_evidence_record", String(input.userId), {
    "learning_profile.id": String(input.learningProfileId),
    "mastery.mission_id": activity ? String(activity._id) : "unplanned",
    "mastery.family": input.family,
    "mastery.launch_kind": input.launchKind,
    "mastery.attribution": attribution,
  });
  return await ctx.db.get(evidenceId);
}

export async function removeActivityEvidence(
  ctx: MutationCtx,
  input: {
    learningProfileId: Id<"learningProfiles">;
    sourceKind: ActivityEvidenceSourceKind;
    sourceId: string;
    now: number;
  },
) {
  const evidence = await ctx.db
    .query("activityEvidence")
    .withIndex("by_sourceKind_and_sourceId", (q) =>
      q.eq("sourceKind", input.sourceKind).eq("sourceId", input.sourceId),
    )
    .unique();
  if (!evidence || evidence.learningProfileId !== input.learningProfileId) return false;

  const activity = evidence.planActivityId
    ? await ctx.db.get(evidence.planActivityId)
    : null;
  await ctx.db.delete(evidence._id);

  if (activity?.fulfillmentEvidenceId === evidence._id) {
    const alternatives = await ctx.db
      .query("activityEvidence")
      .withIndex("by_learningProfileId_and_localDate", (q) => q
        .eq("learningProfileId", input.learningProfileId)
        .eq("localDate", evidence.localDate))
      .order("desc")
      .take(32);
    const replacement = alternatives.find((row) =>
      row.family === activity.family && row.planActivityId === undefined
    );
    if (replacement) {
      await ctx.db.patch(replacement._id, {
        planId: activity.planId,
        planActivityId: activity._id,
        slotKey: activity.slotKey,
        attribution: "reconciled",
      });
      await ctx.db.patch(activity._id, {
        status: "completed",
        sourceId: replacement.sourceId,
        fulfillmentEvidenceId: replacement._id,
        fulfillmentAttribution: "reconciled",
        fulfillmentLaunchKind: replacement.launchKind,
        completedAt: replacement.occurredAt,
        updatedAt: input.now,
      });
    } else {
      await ctx.db.patch(activity._id, {
        status: "pending",
        sourceId: undefined,
        fulfillmentEvidenceId: undefined,
        fulfillmentAttribution: undefined,
        fulfillmentLaunchKind: undefined,
        completedAt: undefined,
        updatedAt: input.now,
      });
    }
    await reconcileLearningPlanStatus(ctx, activity.planId, input.now);
  }

  await invalidateCoachBrief(ctx, input.learningProfileId, input.now);
  return true;
}
