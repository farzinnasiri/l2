import { LEVEL_TARGETS } from "./policy";

function pct(current: number, target: number) {
  return target <= 0 ? 100 : Math.round(Math.min(100, (current / target) * 100));
}

export function calculateLevelReadiness(input: {
  proficiency: number;
  activeVocabulary: number;
  masteredPhrases: number;
  completedPieces: number;
  activeDaysLast14: number;
}) {
  const currentLevel = Math.min(6, Math.max(1, input.proficiency));
  const target = LEVEL_TARGETS[currentLevel] ?? LEVEL_TARGETS[5];
  const raw = [
    { id: "active" as const, label: "Active vocabulary", current: input.activeVocabulary, target: target.active, unit: "terms" },
    { id: "mastered" as const, label: "Stable phrases", current: input.masteredPhrases, target: target.mastered, unit: "phrases" },
    { id: "reading" as const, label: "Reading exposure", current: input.completedPieces, target: target.pieces, unit: "pieces" },
    { id: "rhythm" as const, label: "Practice rhythm", current: input.activeDaysLast14, target: target.days, unit: "days" },
  ];
  const criteria = raw.map((criterion) => ({
    ...criterion,
    progress: pct(criterion.current, criterion.target),
    met: criterion.current >= criterion.target,
  }));
  const readiness = Math.round(criteria.reduce((sum, criterion) => sum + criterion.progress, 0) / criteria.length);
  const isMaxLevel = currentLevel >= 6;
  return {
    currentLevel,
    nextLevel: Math.min(6, currentLevel + 1),
    criteria,
    readiness,
    isMaxLevel,
    assessmentReady: !isMaxLevel && criteria.every((criterion) => criterion.met),
  };
}
