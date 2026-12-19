import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";

const REVIEW_LEASE_MS = 5 * 60_000;

type ReviewedSession = Doc<"guidedLearningSessions"> | Doc<"roleplaySessions"> | Doc<"sceneDescriptionSessions">;

/** Claims the review for this request unless another request started one in the last five minutes. */
export async function claimReview(ctx: MutationCtx, session: ReviewedSession, now: number) {
  if (session.reviewStatus === "generating" && session.reviewGenerationStartedAt !== undefined
    && now - session.reviewGenerationStartedAt < REVIEW_LEASE_MS) return false;
  await ctx.db.patch(session._id, { reviewStatus: "generating", reviewGenerationStartedAt: now, reviewError: undefined, updatedAt: now });
  return true;
}

export async function markReviewFailed(ctx: MutationCtx, session: ReviewedSession, error: string) {
  if (session.review) return;
  await ctx.db.patch(session._id, { reviewStatus: "failed", reviewGenerationStartedAt: undefined, reviewError: error, updatedAt: Date.now() });
}
