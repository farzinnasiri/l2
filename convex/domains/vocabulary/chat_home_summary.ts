import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export async function vocabularyChatHomeSummary(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  todayStart: number,
) {
  const terms = await ctx.db
    .query("terms")
    .withIndex("by_learningProfileId_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId),
    )
    .order("desc")
    .take(500);
  const activeTerms = terms.filter((term) => !term.isArchived);
  return {
    terms,
    termCount: activeTerms.length,
    reviewedToday: activeTerms.filter(
      (term) => term.lastReviewedAt !== null && term.lastReviewedAt >= todayStart,
    ).length,
    capturedToday: activeTerms.filter((term) => term.createdAt >= todayStart)
      .length,
  };
}
