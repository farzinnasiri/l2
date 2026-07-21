import type { Doc } from "../../_generated/dataModel";
import { shuffleRandomly } from "../../platform/random/shuffle";

export const PRACTICE_SELECTION_LIMITS = {
  candidateTerms: 200,
  cooldownHours: 12,
  freshWindowHours: 48,
  srsIntervalsDays: [0, 1, 3, 7, 30],
  poolWeights: {
    overdue: 0.4,
    freshAdds: 0.2,
    bridge: 0.2,
    staleNew: 0.1,
  },
} as const;

export type PracticeMode = "smart" | "newest" | "hardest" | "random";
type TermDoc = Doc<"terms">;

export function selectPracticeTerms(
  allTerms: TermDoc[],
  sessionSize: 5 | 10,
  mode: PracticeMode,
  now: number,
): TermDoc[] {
  const eligible = allTerms.filter((term) => isOutsideCooldown(term, now));

  switch (mode) {
    case "newest":
      return eligible.slice(0, sessionSize);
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
  return hoursSinceReview >= PRACTICE_SELECTION_LIMITS.cooldownHours;
}

function isFreshlyAdded(term: TermDoc, now: number): boolean {
  const hoursSinceCreation = (now - term.createdAt) / 3_600_000;
  return hoursSinceCreation <= PRACTICE_SELECTION_LIMITS.freshWindowHours;
}

function isOverdue(term: TermDoc, now: number): boolean {
  if (term.lastReviewedAt === null) return true;
  const daysSinceReview = (now - term.lastReviewedAt) / 86_400_000;
  const interval = PRACTICE_SELECTION_LIMITS.srsIntervalsDays[term.status] ?? 0;
  return daysSinceReview >= interval;
}

function selectHardestTerms(eligible: TermDoc[], sessionSize: number): TermDoc[] {
  return [...eligible]
    .sort((a, b) => b.reviewCount / (b.status + 1) - a.reviewCount / (a.status + 1))
    .slice(0, sessionSize);
}

function selectSmartTerms(eligible: TermDoc[], sessionSize: number, now: number): TermDoc[] {
  const overdue = eligible.filter((term) => term.status > 0 && isOverdue(term, now));
  const freshAdds = eligible.filter((term) => term.status === 0 && isFreshlyAdded(term, now));
  const staleNew = eligible.filter((term) => term.status === 0 && !isFreshlyAdded(term, now));
  const selectedOverdue = shuffleRandomly(overdue).slice(0, Math.floor(sessionSize * PRACTICE_SELECTION_LIMITS.poolWeights.overdue));
  const selectedFreshAdds = shuffleRandomly(freshAdds).slice(0, Math.floor(sessionSize * PRACTICE_SELECTION_LIMITS.poolWeights.freshAdds));
  const selectedStaleNew = shuffleRandomly(staleNew).slice(0, Math.floor(sessionSize * PRACTICE_SELECTION_LIMITS.poolWeights.staleNew));
  const selectedIds = new Set([...selectedOverdue, ...selectedFreshAdds, ...selectedStaleNew].map((term) => term._id));
  const bridgeCandidates = selectBridgeCandidates(
    [...selectedOverdue, ...selectedFreshAdds, ...selectedStaleNew],
    eligible.filter((term) => !selectedIds.has(term._id)),
  );
  const selectedBridge = shuffleRandomly(bridgeCandidates).slice(0, Math.floor(sessionSize * PRACTICE_SELECTION_LIMITS.poolWeights.bridge));
  let selection = [...selectedOverdue, ...selectedFreshAdds, ...selectedBridge, ...selectedStaleNew];
  if (selection.length < sessionSize) {
    const alreadySelected = new Set(selection.map((term) => term._id));
    selection = [
      ...selection,
      ...shuffleRandomly(eligible.filter((term) => !alreadySelected.has(term._id))).slice(0, sessionSize - selection.length),
    ];
  }
  return shuffleRandomly(selection).slice(0, sessionSize);
}

function selectBridgeCandidates(selected: TermDoc[], candidates: TermDoc[]): TermDoc[] {
  const candidateById = new Map<TermDoc["_id"], TermDoc>();
  for (const selectedTerm of selected) {
    for (const meaning of selectedTerm.meanings) {
      const context = meaning.contextPhrase?.toLowerCase() ?? "";
      for (const candidate of candidates) {
        if (context.includes(candidate.termLower)) candidateById.set(candidate._id, candidate);
      }
    }
  }
  return [...candidateById.values()];
}
