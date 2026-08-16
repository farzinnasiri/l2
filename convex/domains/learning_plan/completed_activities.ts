import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { activityEvidenceAvailability } from "./availability";

type ReadCtx = QueryCtx | MutationCtx;

export async function completedLearningActivitiesSince(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  sinceAt: number,
) {
  const [activities, evidence] = await Promise.all([
    ctx.db
      .query("masteryMissions")
      .withIndex("by_learningProfileId_and_status_and_completedAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .eq("status", "completed")
        .gte("completedAt", sinceAt))
      .order("desc")
      .take(120),
    ctx.db
      .query("activityEvidence")
      .withIndex("by_learningProfileId_and_occurredAt", (q) => q
        .eq("learningProfileId", learningProfileId)
        .gte("occurredAt", sinceAt))
      .order("desc")
      .take(120),
  ]);
  const activityById = new Map(activities.map((activity) => [activity._id, activity]));
  return [
    ...evidence.map((item) => ({
      completedAt: item.occurredAt,
      availability: item.planActivityId
        ? activityById.get(item.planActivityId)?.availability ?? "coach_window" as const
        : activityEvidenceAvailability(item.launchKind),
    })),
    ...activities
      .filter((activity) => !activity.fulfillmentEvidenceId && activity.completedAt)
      .map((activity) => ({
        completedAt: activity.completedAt!,
        availability: activity.availability ?? "coach_window" as const,
      })),
  ];
}
