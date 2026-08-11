import type { Doc, Id } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { collectLearningPlanState, type ActivityEvidenceSnapshot } from "./evidence";
import { calculateLevelReadiness } from "./level_readiness";
import { validatedLocalDate } from "./time";
import { liveLearningPlanActivities } from "./activities";
import { EVERYDAY_1000_ACTIVITY_ID } from "./everyday_activity";
import { LEARNING_PLAN_POLICY_VERSION } from "./policy";

function activityHref(activity: Doc<"masteryMissions">) {
  const route = activity.launch.kind === "practice"
    ? "/practice"
    : activity.launch.kind === "digest"
      ? "/feed"
      : activity.launch.kind === "capture"
        ? "/library"
        : "/chat";
  return `${route}?activity=${activity._id}`;
}

function activityView(activity: Doc<"masteryMissions">) {
  const availability = activity.availability ?? (activity.launch.kind === "practice" || activity.launch.kind === "digest" || activity.launch.kind === "capture" ? "anytime" : "coach_window");
  return {
    id: activity._id,
    activityId: activity.activityId,
    family: activity.family,
    title: activity.title,
    detail: activity.detail,
    status: activity.status,
    cycle: activity.cycle,
    href: activityHref(activity),
    availability,
    launchKind: activity.launch.kind === "digest" ? "reading" as const : activity.launch.kind,
    swappable: activity.activityId !== EVERYDAY_1000_ACTIVITY_ID,
  };
}

async function learningPlanView(ctx: QueryCtx, plan: Doc<"masteryPlans"> | null) {
  if (!plan) return null;
  const visible = await liveLearningPlanActivities(ctx, plan._id);
  const base = visible.filter((activity) => activity.cycle === 0);
  return {
    id: plan._id,
    status: plan.status,
    needsRefresh: plan.policyVersion !== LEARNING_PLAN_POLICY_VERSION,
    swapUsed: plan.swapUsed,
    supplementalAdded: plan.supplementalAdded,
    baseComplete: base.length > 0 && base.every((activity) => activity.status === "completed"),
    completedCount: visible.filter((activity) => activity.status === "completed").length,
    totalCount: visible.length,
    activities: visible.map(activityView),
  };
}

export async function learningPlanOverview(ctx: QueryCtx, input: {
  userId: Id<"users">;
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  now?: number;
  evidence?: ActivityEvidenceSnapshot;
}) {
  const now = input.now ?? Date.now();
  const localDate = validatedLocalDate(input.localDate, input.timeZone, now);
  const [state, plan] = await Promise.all([
    collectLearningPlanState(ctx, { ...input, localDate, now }),
    ctx.db.query("masteryPlans")
      .withIndex("by_learningProfileId_and_localDate", (q) =>
        q.eq("learningProfileId", input.learningProfileId).eq("localDate", localDate),
      )
      .unique(),
  ]);
  return {
    localDate,
    languageBattery: state.languageBattery,
    heatmap: state.heatmap,
    daysSinceActivity: state.daysSinceActivity,
    outsideL2: {
      ...state.outsideInput,
      progress: Math.min(1, state.outsideInput.effectiveMinutes / state.outsideInput.targetEffectiveMinutes),
      completed: state.outsideInput.effectiveMinutes >= state.outsideInput.targetEffectiveMinutes,
    },
    stats: {
      totalTermCount: state.totalTermCount,
      activeTermCount: state.activeTermCount,
      masteredTermCount: state.masteredTermCount,
      completedReadingCount: state.completedReadingCount,
    },
    level: calculateLevelReadiness({
      proficiencyLevel: state.proficiencyLevel,
      activeTermCount: state.activeTermCount,
      masteredTermCount: state.masteredTermCount,
      completedReadingCount: state.completedReadingCount,
      activeDaysLast14: state.activeDaysLast14,
    }),
    plan: await learningPlanView(ctx, plan),
  };
}
