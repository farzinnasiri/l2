import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";

export function learnerTimeZone(profile: Pick<Doc<"learningProfiles">, "budgetTimeZone">) {
  return profile.budgetTimeZone ?? "UTC";
}

export async function timeZoneFromLegacyClocks(ctx: QueryCtx, profile: Doc<"learningProfiles">) {
  if (profile.budgetTimeZone) return undefined;
  const schedule = await ctx.db.query("coachSchedules")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", profile._id)).unique();
  const plan = await ctx.db.query("masteryPlans")
    .withIndex("by_learningProfileId_and_createdAt", (q) => q.eq("learningProfileId", profile._id))
    .order("desc").first();
  return schedule?.timeZone ?? plan?.timeZone;
}
