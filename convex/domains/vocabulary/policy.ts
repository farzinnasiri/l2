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

export function nextSrsLevel(
  currentLevel: 0 | 1 | 2 | 3 | 4,
  outcome: ReviewOutcome,
): 0 | 1 | 2 | 3 | 4 {
  if (outcome === "review") return currentLevel;
  return Math.min(4, currentLevel + 1) as 0 | 1 | 2 | 3 | 4;
}
