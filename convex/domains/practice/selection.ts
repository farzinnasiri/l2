import type { Doc } from "../../_generated/dataModel";
import { shuffleRandomly } from "../../platform/random/shuffle";
import { srsDueAt } from "../vocabulary/policy";

export const PRACTICE_SELECTION_LIMITS = {
  fairnessCandidates: 200,
  newestCandidates: 80,
  cooldownHours: 12,
  recoveryCooldownHours: 1,
  freshWindowHours: 48,
} as const;

export type PracticeMode = "smart" | "newest" | "hardest" | "random";
type TermDoc = Doc<"terms">;

export function selectPracticeTerms(
  allTerms: TermDoc[],
  sessionSize: Doc<"practiceSessions">["requestedSize"],
  mode: PracticeMode,
  now: number,
  options?: { everydayJourney?: boolean },
): TermDoc[] {
  if (!options?.everydayJourney) {
    return selectByMode(allTerms.filter(term => isOutsideCooldown(term, now)), sessionSize, mode, now);
  }
  const unseen = allTerms.filter(term => term.reviewCount === 0).slice(0, sessionSize);
  const reviews = allTerms.filter(term => term.reviewCount > 0);
  return [...unseen, ...selectByMode(reviews, sessionSize - unseen.length, mode, now)];
}

function selectByMode(eligible: TermDoc[], sessionSize: number, mode: PracticeMode, now: number) {
  if (sessionSize === 0) return [];
  switch (mode) {
    case "newest":
      return [...eligible].sort((a, b) => b.createdAt - a.createdAt).slice(0, sessionSize);
    case "hardest":
      return selectHardestTerms(eligible, sessionSize);
    case "random":
      return shuffleRandomly(eligible).slice(0, sessionSize);
    case "smart":
      return selectSmartTerms(eligible, sessionSize, now);
  }
}

function isOutsideCooldown(term: TermDoc, now: number): boolean {
  if (term.lastReviewedAt === null) return true;
  const hoursSinceReview = (now - term.lastReviewedAt) / 3_600_000;
  const cooldown = term.lastReviewOutcome === "review"
    ? PRACTICE_SELECTION_LIMITS.recoveryCooldownHours
    : PRACTICE_SELECTION_LIMITS.cooldownHours;
  return hoursSinceReview >= cooldown;
}

function isFreshlyAdded(term: TermDoc, now: number): boolean {
  const hoursSinceCreation = (now - term.createdAt) / 3_600_000;
  return hoursSinceCreation <= PRACTICE_SELECTION_LIMITS.freshWindowHours;
}

function isOverdue(term: TermDoc, now: number): boolean {
  return now >= dueAt(term);
}

function selectHardestTerms(eligible: TermDoc[], sessionSize: number): TermDoc[] {
  return [...eligible]
    .sort((a, b) => b.reviewCount / (b.status + 1) - a.reviewCount / (a.status + 1))
    .slice(0, sessionSize);
}

function selectSmartTerms(eligible: TermDoc[], sessionSize: number, now: number): TermDoc[] {
  const overdue = eligible
    .filter((term) => term.status > 0 && isOverdue(term, now))
    .sort((left, right) => dueAt(left) - dueAt(right));
  const freshAdds = eligible
    .filter((term) => term.status === 0 && isFreshlyAdded(term, now))
    .sort((left, right) => right.createdAt - left.createdAt);
  const coverage = eligible
    .filter((term) => term.lastReviewedAt === null || isOverdue(term, now))
    .sort(compareCoveragePriority);
  const difficult = [...eligible]
    .sort((left, right) => difficultyScore(right) - difficultyScore(left));

  const selectedCoverage = takeVaried(coverage, Math.ceil(sessionSize * 0.3), sessionSize);
  const selectedOverdue = takeVaried(overdue, Math.ceil(sessionSize * 0.3), sessionSize);
  const selectedFreshAdds = takeVaried(freshAdds, Math.floor(sessionSize * 0.2), sessionSize);
  const selectedDifficult = takeVaried(difficult, Math.floor(sessionSize * 0.2), sessionSize);
  const selectedIds = new Set(
    [...selectedCoverage, ...selectedOverdue, ...selectedFreshAdds, ...selectedDifficult]
      .map((term) => term._id),
  );
  const bridgeCandidates = selectBridgeCandidates(
    [...selectedCoverage, ...selectedOverdue, ...selectedFreshAdds, ...selectedDifficult],
    eligible.filter((term) => !selectedIds.has(term._id)),
  );
  const selectedBridge = shuffleRandomly(bridgeCandidates).slice(0, Math.max(1, Math.floor(sessionSize * 0.1)));
  let selection = uniqueTerms([
    ...selectedCoverage,
    ...selectedOverdue,
    ...selectedFreshAdds,
    ...selectedDifficult,
    ...selectedBridge,
  ]);
  if (selection.length < sessionSize) {
    const alreadySelected = new Set(selection.map((term) => term._id));
    selection = [
      ...selection,
      ...takeVaried(
        eligible
          .filter((term) => !alreadySelected.has(term._id))
          .sort(compareCoveragePriority),
        sessionSize - selection.length,
        sessionSize,
      ),
    ];
  }
  return shuffleRandomly(selection).slice(0, sessionSize);
}

function dueAt(term: TermDoc): number {
  return srsDueAt(term.status, term.lastReviewedAt);
}

function compareCoveragePriority(left: TermDoc, right: TermDoc): number {
  if (left.lastReviewedAt === null && right.lastReviewedAt !== null) return -1;
  if (left.lastReviewedAt !== null && right.lastReviewedAt === null) return 1;
  return (left.lastReviewedAt ?? left.createdAt) - (right.lastReviewedAt ?? right.createdAt);
}

function difficultyScore(term: TermDoc): number {
  const recoveryBoost = term.lastReviewOutcome === "review" ? 4 : 0;
  return recoveryBoost + term.reviewCount / (term.status + 1);
}

function takeVaried(terms: TermDoc[], count: number, sessionSize: number): TermDoc[] {
  if (count <= 0) return [];
  const priorityBand = terms.slice(0, Math.max(count, sessionSize * 2));
  return shuffleRandomly(priorityBand).slice(0, count);
}

function uniqueTerms(terms: TermDoc[]): TermDoc[] {
  const byId = new Map<TermDoc["_id"], TermDoc>();
  for (const term of terms) byId.set(term._id, term);
  return [...byId.values()];
}

function selectBridgeCandidates(selected: TermDoc[], candidates: TermDoc[]): TermDoc[] {
  const candidateById = new Map<TermDoc["_id"], TermDoc>();
  for (const selectedTerm of selected) {
    for (const meaning of selectedTerm.meanings) {
      for (const example of meaning.examples) {
        const context = example.text.toLowerCase();
        for (const candidate of candidates) {
          if (context.includes(candidate.termLower)) candidateById.set(candidate._id, candidate);
        }
      }
    }
  }
  return [...candidateById.values()];
}
