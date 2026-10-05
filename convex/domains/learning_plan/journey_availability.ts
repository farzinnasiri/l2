import type { QueryCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";

export async function catchUpUnlocked(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  return Boolean(await ctx.db.query("masteryMissions")
    .withIndex("by_learningProfileId_and_status", q => q.eq("learningProfileId", learningProfileId).eq("status", "completed"))
    .first());
}
