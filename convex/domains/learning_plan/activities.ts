import type { Doc } from "../../_generated/dataModel";
import type { LearningActivityLaunch } from "./model";
import type { PlannedActivity } from "./planner";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { LEARNING_PLAN_MAX_DAY_ROWS } from "./policy";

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
        .take(LEARNING_PLAN_MAX_DAY_ROWS),
    ),
  );
  return byStatus
    .flat()
    .sort((left, right) =>
      left.ordinal - right.ordinal || left._creationTime - right._creationTime
    );
}

export function storedActivityLaunch(launch: LearningActivityLaunch): Doc<"masteryMissions">["launch"] {
  if (launch.kind === "reading") {
    return { kind: "digest", digestItemId: launch.readingId as Doc<"digestItems">["_id"] };
  }
  if (launch.kind === "reading_lab") {
    const { interestAreaId, ...rest } = launch;
    return { ...rest, domainId: interestAreaId };
  }
  if (launch.kind === "capture") {
    const { interestAreaId, ...rest } = launch;
    return { ...rest, domainId: interestAreaId };
  }
  return launch;
}

export async function insertActivities(ctx: MutationCtx, input: {
  plan: Doc<"masteryPlans">;
  activities: Array<PlannedActivity & { slotKey?: string }>;
  cycle: 0 | 1;
  startOrdinal: number;
}) {
  const now = Date.now();
  const ids: Doc<"masteryMissions">["_id"][] = [];
  for (const [index, activity] of input.activities.entries()) {
    ids.push(await ctx.db.insert("masteryMissions", {
      planId: input.plan._id,
      learningProfileId: input.plan.learningProfileId,
      language: input.plan.language,
      ordinal: input.startOrdinal + index,
      cycle: input.cycle,
      activityId: activity.activityId,
      family: activity.family,
      title: activity.title,
      detail: activity.detail,
      reasonCode: activity.reasonCode,
      status: "pending",
      launch: storedActivityLaunch(activity.launch),
      availability: activity.availability,
      slotKey: activity.slotKey
        ?? `${activity.slotKind ?? (input.cycle === 0 ? "capability" : "supplemental")}:${activity.family}:${input.startOrdinal + index}`,
      slotKind: activity.slotKind ?? (input.cycle === 0 ? "capability" : "supplemental"),
      selectionScore: activity.selectionScore,
      createdAt: now,
      updatedAt: now,
    }));
  }
  return ids;
}
