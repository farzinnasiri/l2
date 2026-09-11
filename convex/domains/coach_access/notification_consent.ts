import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export async function notificationConsentForProfile(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
) {
  const schedule = await ctx.db
    .query("coachSchedules")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .unique();
  if (!schedule) return null;
  return {
    timeZone: schedule.timeZone,
    notificationsEnabled: schedule.notificationsEnabled,
    status: schedule.status,
  };
}
