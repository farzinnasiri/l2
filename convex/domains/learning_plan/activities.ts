import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { LEARNING_PLAN_MAX_DAILY_ACTIVITIES } from "./policy";

const LIVE_ACTIVITY_STATUSES = [
  "pending",
  "in_progress",
  "completed",
  "blocked",
] as const satisfies readonly Doc<"masteryMissions">["status"][];

export async function liveLearningPlanActivities(
  ctx: QueryCtx | MutationCtx,
  planId: Doc<"masteryPlans">["_id"],
) {
  const byStatus = await Promise.all(
    LIVE_ACTIVITY_STATUSES.map((status) =>
      ctx.db
        .query("masteryMissions")
        .withIndex("by_planId_and_status_and_ordinal", (q) =>
          q.eq("planId", planId).eq("status", status),
        )
        .take(LEARNING_PLAN_MAX_DAILY_ACTIVITIES),
    ),
  );
  return byStatus
    .flat()
    .sort((left, right) =>
      left.ordinal - right.ordinal || left._creationTime - right._creationTime
    )
    .slice(0, LEARNING_PLAN_MAX_DAILY_ACTIVITIES);
}
