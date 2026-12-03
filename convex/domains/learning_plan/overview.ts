import { CATCH_UP_ACTIVITY_ID } from "./catch_up";
import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import {
  collectLearningPlanState,
  type ActivityEvidenceSnapshot,
} from "./evidence";
import { calculateLevelReadiness } from "./level_readiness";
import { validatedLocalDate } from "../../platform/time/local_calendar";
import { liveLearningPlanActivities } from "./activities";
import { isLockInActivity } from "../../../src/domains/challenges/lock-in";
import { EVERYDAY_1000_ACTIVITY_ID } from "./everyday_activity";
import { learningActivityAvailability } from "./availability";
import { learningActivityLabel } from "./activity_identity";
import { planDailyActivities } from "./planner";
import type { LearningPlanState } from "./state";
import { dueCommitment } from "../../../src/domains/learning-plan/commitment-follow-up";
import { addressedCommitmentIdsForPlan } from "./addressed_commitments";
import { FEATURES } from "../../../src/constants/features";

function activityHref(activity: Doc<"masteryMissions">) {
  const route =
    activity.launch.kind === "practice"
      ? "/practice"
      : activity.launch.kind === "digest"
        ? "/feed"
        : activity.launch.kind === "capture"
          ? "/library"
          : "/home";
  return `${route}?activity=${activity._id}`;
}

/** About how long an activity takes, for its row. Lock-in parts carry their own estimate. */
export function activityMinutes(activity: Pick<Doc<"masteryMissions">, "launch" | "estimatedMinutes">) {
  if (activity.estimatedMinutes !== undefined) return activity.estimatedMinutes;
  switch (activity.launch.kind) {
    case "practice": return activity.launch.size;
    case "speaking": return Math.round(activity.launch.plannedSeconds / 60);
    case "guided_learning": return 20;
    case "roleplay":
    case "reading_lab": return 15;
    case "capture": return 5;
    default: return 10;
  }
}

function activityView(
  activity: Doc<"masteryMissions">,
  swappableActivityIds: Set<string>,
) {
  const availability = learningActivityAvailability(activity);
  const reconciled =
    activity.fulfillmentAttribution === "reconciled" &&
    activity.fulfillmentLaunchKind !== undefined;
  return {
    id: activity._id,
    activityId: activity.activityId,
    family: activity.family,
    title: reconciled
      ? learningActivityLabel(activity.fulfillmentLaunchKind!)
      : activity.title,
    detail: reconciled
      ? "Completed outside today’s suggestions."
      : activity.detail,
    status: activity.status,
    cycle: activity.cycle,
    href: activity.status === "completed" ? null : activityHref(activity),
    availability,
    launchKind:
      activity.launch.kind === "digest"
        ? ("reading" as const)
        : activity.launch.kind,
    swappable: swappableActivityIds.has(activity.activityId),
    minutes: activityMinutes(activity),
    lockIn: isLockInActivity(activity.activityId),
  };
}

async function learningPlanView(
  ctx: QueryCtx,
  plan: Doc<"masteryPlans"> | null,
  evidence: Doc<"activityEvidence">[],
  state: LearningPlanState,
) {
  if (!plan) return null;
  // Catch-up is retired; a row created before that can linger until the plan is
  // next ensured, so keep it out of the count and the list.
  const visible = (await liveLearningPlanActivities(ctx, plan._id))
    .filter((activity) => FEATURES.CATCH_UP_JOURNEY_ENABLED || activity.activityId !== CATCH_UP_ACTIVITY_ID);
  const existingActivityIds = visible.map((activity) => activity.activityId);
  const swappableFamilies = new Set(
    visible
      .filter((activity) => activity.activityId !== EVERYDAY_1000_ACTIVITY_ID)
      .map((activity) => activity.family)
      .filter(
        (family) =>
          planDailyActivities(state, {
            cycle: 1,
            existingActivityIds,
            coachWindow: Boolean(plan.appointmentOccurrenceId),
            coachActivityCount: 1,
            replacementFamily: family,
          }).activities.length > 0,
      ),
  );
  const swappableActivityIds = new Set(
    visible
      .filter((activity) => activity.slotKind !== "fixed_commitment" && activity.activityId !== CATCH_UP_ACTIVITY_ID
        && activity.activityId !== EVERYDAY_1000_ACTIVITY_ID && swappableFamilies.has(activity.family))
      .map((activity) => activity.activityId),
  );
  const base = visible.filter((activity) => activity.cycle === 0);
  const alsoCompletedEvidence = evidence
    .filter(
      (item) => item.attribution === "unplanned" || item.planId !== plan._id,
    )
    .sort((left, right) => right.occurredAt - left.occurredAt);
  const alsoCompleted = await Promise.all(
    alsoCompletedEvidence.map(async (item) => {
      let detail: string | null = null;
      if (item.sourceKind === "guided_learning_session") {
        const session = await ctx.db.get(
          item.sourceId as Id<"guidedLearningSessions">,
        );
        detail = session?.request.target.label ?? null;
      } else if (item.sourceKind === "roleplay_session") {
        const session = await ctx.db.get(
          item.sourceId as Id<"roleplaySessions">,
        );
        detail = session?.scenario?.title ?? session?.request.situation ?? null;
      } else if (item.sourceKind === "scene_description_session") {
        const session = await ctx.db.get(
          item.sourceId as Id<"sceneDescriptionSessions">,
        );
        detail = session?.plan?.title ?? session?.request.topic ?? null;
      } else if (item.sourceKind === "speaking_session") {
        const session = await ctx.db.get(
          item.sourceId as Id<"speakingSessions">,
        );
        detail = session?.mode === "planned_practice"
          ? "Planned speaking practice"
          : "Open conversation";
      }
      return {
        id: item._id,
        launchKind: item.launchKind,
        title: learningActivityLabel(item.launchKind),
        detail,
      };
    }),
  );
  return {
    id: plan._id,
    status: plan.status,
    needsPublish: plan.publishedAt === undefined,
    swapUsed: plan.swapUsed,
    supplementalAdded: plan.supplementalAdded,
    baseComplete:
      base.length > 0 &&
      base.every((activity) => activity.status === "completed"),
    completedCount: visible.filter(
      (activity) => activity.status === "completed",
    ).length,
    totalCount: visible.length,
    activities: visible.map((activity) =>
      activityView(activity, swappableActivityIds),
    ),
    alsoCompleted,
  };
}

export async function learningPlanOverview(
  ctx: QueryCtx,
  input: {
    userId: Id<"users">;
    learningProfileId: Id<"learningProfiles">;
    localDate: string;
    timeZone: string;
    now?: number;
    evidence?: ActivityEvidenceSnapshot;
  },
) {
  const now = input.now ?? Date.now();
  const localDate = validatedLocalDate(input.localDate, input.timeZone, now);
  const [state, plan, activityEvidence, agreement] =
    await Promise.all([
      collectLearningPlanState(ctx, { ...input, localDate, now }),
      ctx.db
        .query("masteryPlans")
        .withIndex("by_learningProfileId_and_localDate", (q) =>
          q
            .eq("learningProfileId", input.learningProfileId)
            .eq("localDate", localDate),
        )
        .unique(),
      ctx.db
        .query("activityEvidence")
        .withIndex("by_learningProfileId_and_localDate", (q) =>
          q
            .eq("learningProfileId", input.learningProfileId)
            .eq("localDate", localDate),
        )
        .collect(),
      FEATURES.LEARNING_PLAN_FOLLOW_UP_ENABLED
        ? ctx.db
            .query("learningPlanAgreements")
            .withIndex("by_learningProfileId", (q) =>
              q.eq("learningProfileId", input.learningProfileId),
            )
            .unique()
        : null,
    ]);
  return {
    localDate,
    languageBattery: state.languageBattery,
    heatmap: state.heatmap,
    daysSinceActivity: state.daysSinceActivity,
    outsideL2: {
      ...state.outsideInput,
      progress: Math.min(
        1,
        state.outsideInput.effectiveMinutes /
          state.outsideInput.targetEffectiveMinutes,
      ),
      completed:
        state.outsideInput.effectiveMinutes >=
        state.outsideInput.targetEffectiveMinutes,
    },
    stats: {
      totalTermCount: state.totalTermCount,
      activeTermCount: state.activeTermCount,
      masteredTermCount: state.masteredTermCount,
      completedReadingCount: state.completedReadingCount,
    },
    level: calculateLevelReadiness({
      proficiencyLevel: state.proficiencyLevel,
      examinationProgress: state.examinationProgress,
      activeTermCount: state.activeTermCount,
      masteredTermCount: state.masteredTermCount,
      completedReadingCount: state.completedReadingCount,
      activeDaysLast14: state.activeDaysLast14,
    }),
    dueCommitment: dueCommitment(
      agreement?.agreed,
      agreement?.agreed?.commitments
        ? await addressedCommitmentIdsForPlan(
            ctx,
            input.learningProfileId,
            agreement.agreed.commitments,
          )
        : new Set<string>(),
      localDate,
    ),
    plan: await learningPlanView(ctx, plan, activityEvidence, state),
  };
}

export async function learningPlanActivitySummaryForDate(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
  localDate: string,
) {
  const plan = await ctx.db
    .query("masteryPlans")
    .withIndex("by_learningProfileId_and_localDate", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("localDate", localDate),
    )
    .unique();
  if (!plan) return [];
  const activities = await liveLearningPlanActivities(ctx, plan._id);
  return activities.map((activity) => ({
    title: activity.title,
    status: activity.status,
    availability: learningActivityAvailability(activity),
  }));
}
