import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

type ReadCtx = QueryCtx | MutationCtx;

export async function resolveSpeakingLearningActivity(
  ctx: ReadCtx,
  learningProfileId: Id<"learningProfiles">,
  learningActivityId?: Id<"masteryMissions">,
  returningTranscript = false,
) {
  if (!learningActivityId) return null;
  const activity = await ctx.db.get(learningActivityId);
  if (returningTranscript && !activity) return null;
  if (
    !activity
    || activity.learningProfileId !== learningProfileId
    || activity.launch.kind !== "speaking"
  ) {
    throw new ConvexError({ code: "SPEAKING_ACTIVITY_NOT_AVAILABLE" });
  }
  if (returningTranscript && (activity.status === "completed" || activity.status === "replaced" || activity.status === "blocked")) return null;
  if (activity.status === "completed" || activity.status === "replaced") {
    throw new ConvexError({ code: "SPEAKING_ACTIVITY_NOT_AVAILABLE" });
  }
  if (activity.status === "blocked") {
    throw new ConvexError({ code: "SPEAKING_ACTIVITY_BLOCKED" });
  }
  return activity;
}

export async function markSpeakingLearningActivityStarted(
  ctx: MutationCtx,
  activity: Doc<"masteryMissions"> | null,
  now: number,
) {
  if (!activity || activity.status !== "pending") return;
  await ctx.db.patch(activity._id, {
    status: "in_progress",
    startedAt: now,
    updatedAt: now,
  });
}
