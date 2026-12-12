import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";

export function projectRecordedPracticeTermResult(
  session: Doc<"practiceSessions">,
  term: Doc<"terms">,
) {
  const promoted = session.promotedTermIds.includes(term._id);
  return {
    termId: term._id,
    previousLevel: promoted
      ? Math.max(0, term.status - 1) as Doc<"terms">["status"]
      : term.status,
    nextLevel: term.status,
    promoted,
    held: session.unassessedTermIds?.includes(term._id) ? "unassessed" as const : null,
    needsReview: session.difficultTermIds.includes(term._id),
    sessionCompleted: session.status === "completed",
    journeyCompleted: session.everydayJourneyCompleted === true,
  };
}

export async function appendPracticeSessionResult(
  ctx: MutationCtx,
  args: {
    session: Doc<"practiceSessions">;
    termId: Id<"terms">;
    promoted: boolean;
    unassessed: boolean;
    needsReview: boolean;
    recordedAt: number;
  },
) {
  const completedTermIds = [...args.session.completedTermIds, args.termId];
  const promotedTermIds = args.promoted
    ? [...args.session.promotedTermIds, args.termId]
    : args.session.promotedTermIds;
  const needsReviewTermIds = args.needsReview
    ? [...args.session.difficultTermIds, args.termId]
    : args.session.difficultTermIds;
  const unassessedTermIds = args.unassessed
    ? [...(args.session.unassessedTermIds ?? []), args.termId]
    : args.session.unassessedTermIds;
  const sessionCompleted = completedTermIds.length >= args.session.termIds.length;

  await ctx.db.patch(args.session._id, {
    completedTermIds,
    promotedTermIds,
    difficultTermIds: needsReviewTermIds,
    unassessedTermIds,
    status: sessionCompleted ? "completed" : "active",
    completedAt: sessionCompleted ? args.recordedAt : undefined,
  });

  return {
    sessionCompleted,
    assessedCount: completedTermIds.length - (unassessedTermIds?.length ?? 0),
    promotedCount: promotedTermIds.length,
    needsReviewCount: needsReviewTermIds.length,
  };
}
