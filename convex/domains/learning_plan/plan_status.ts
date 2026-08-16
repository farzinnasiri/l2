import type { Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { liveLearningPlanActivities } from "./activities";

export async function reconcileLearningPlanStatus(
  ctx: MutationCtx,
  planId: Id<"masteryPlans">,
  now: number,
) {
  const plan = await ctx.db.get(planId);
  if (!plan) return;
  const activities = await liveLearningPlanActivities(ctx, planId);
  const base = activities.filter((activity) => activity.cycle === 0);
  const baseComplete = base.length > 0 && base.every((activity) => activity.status === "completed");
  const allComplete = activities.length > 0 && activities.every((activity) => activity.status === "completed");
  await ctx.db.patch(planId, {
    status: allComplete ? "completed" : "active",
    baseCompletedAt: baseComplete ? plan.baseCompletedAt ?? now : undefined,
    completedAt: allComplete ? plan.completedAt ?? now : undefined,
    updatedAt: now,
  });
}
