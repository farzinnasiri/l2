import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import { nextSrsLevel, type ReviewOutcome } from "./policy";
import { applyEverydayMasteryTransition } from "./everyday_journey";

export async function applyPracticeReview(
  ctx: MutationCtx,
  args: {
    term: Doc<"terms">;
    userId: Id<"users">;
    outcome: ReviewOutcome;
    recalled: boolean;
    source: { practiceSessionId: Id<"practiceSessions"> } | { zoneSessionId: Id<"zoneSessions"> };
    reviewedAt: number;
  },
) {
  const { level: nextLevel, held } = nextSrsLevel(
    { level: args.term.status, lastReviewedAt: args.term.lastReviewedAt },
    { outcome: args.outcome, recalled: args.recalled, reviewedAt: args.reviewedAt },
  );
  const practiceSessionId = "practiceSessionId" in args.source ? args.source.practiceSessionId : undefined;
  const everydayTransition = await applyEverydayMasteryTransition(
    ctx,
    args.term,
    nextLevel,
    {
      userId: args.userId,
      source: "practice",
      practiceSessionId,
    },
  );
  await ctx.db.patch(args.term._id, {
    status: nextLevel,
    reviewCount: args.term.reviewCount + 1,
    lastReviewedAt: held === "not_due" ? args.term.lastReviewedAt : args.reviewedAt,
    lastReviewOutcome: args.outcome,
    ...("zoneSessionId" in args.source
      ? { lastZoneSessionId: args.source.zoneSessionId }
      : { lastPracticeSessionId: args.source.practiceSessionId }),
    updatedAt: args.reviewedAt,
  });

  return {
    previousLevel: args.term.status,
    nextLevel,
    promoted: nextLevel > args.term.status,
    held,
    journeyCompleted: everydayTransition.journeyCompleted,
    journeyPriority: everydayTransition.priority,
    journeyMastered: everydayTransition.mastered,
  };
}
