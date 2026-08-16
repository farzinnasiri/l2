import type { Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";

export async function invalidateCoachBrief(
  ctx: MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  now: number,
) {
  const brief = await ctx.db
    .query("coachBriefs")
    .withIndex("by_learningProfileId", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .unique();
  if (!brief || brief.dirty) return false;
  await ctx.db.patch(brief._id, { dirty: true, updatedAt: now });
  return true;
}
