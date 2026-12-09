export type TermSortField = "createdAt" | "status" | "reviewCount";
export type SortDirection = "asc" | "desc";
export type ReviewOutcome = "promote" | "review";

export function sortTerms<T extends Record<TermSortField, number>>(
  terms: T[],
  sortBy: TermSortField,
  sortDirection: SortDirection,
) {
  return [...terms].sort((a, b) => {
    const difference = a[sortBy] - b[sortBy];
    return sortDirection === "asc" ? difference : -difference;
  });
}

type SrsLevel = 0 | 1 | 2 | 3 | 4;

export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 30] as const;
export const RECOGNITION_CEILING: SrsLevel = 2;

export function srsDueAt(level: SrsLevel, lastReviewedAt: number | null) {
  if (lastReviewedAt === null) return Number.NEGATIVE_INFINITY;
  return lastReviewedAt + SRS_INTERVAL_DAYS[level] * 86_400_000;
}

export type SrsTransition = { level: SrsLevel; held: "not_due" | "needs_recall" | null };

export function nextSrsLevel(
  current: { level: SrsLevel; lastReviewedAt: number | null },
  review: { outcome: ReviewOutcome; recalled: boolean; reviewedAt: number },
): SrsTransition {
  if (review.outcome === "review") {
    return { level: (current.level === 0 ? 0 : Math.max(1, current.level - 1)) as SrsLevel, held: null };
  }
  if (current.level === 4) return { level: 4, held: null };
  if (review.reviewedAt < srsDueAt(current.level, current.lastReviewedAt)) return { level: current.level, held: "not_due" };
  if (current.level >= RECOGNITION_CEILING && !review.recalled) return { level: current.level, held: "needs_recall" };
  return { level: (current.level + 1) as SrsLevel, held: null };
}
