import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { nextSrsLevel, type ReviewOutcome } from "./policy";

export async function applyPracticeReview(
  ctx: MutationCtx,
  args: {
    term: Doc<"terms">;
    outcome: ReviewOutcome;
    practiceSessionId: Id<"practiceSessions">;
    reviewedAt: number;
  },
) {
  const nextLevel = nextSrsLevel(args.term.status, args.outcome);
  await ctx.db.patch(args.term._id, {
    status: nextLevel,
    reviewCount: args.term.reviewCount + 1,
    lastReviewedAt: args.reviewedAt,
    lastReviewOutcome: args.outcome,
    lastPracticeSessionId: args.practiceSessionId,
    updatedAt: args.reviewedAt,
  });

  return {
    previousLevel: args.term.status,
    nextLevel,
    promoted: nextLevel > args.term.status,
  };
}
