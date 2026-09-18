import { LEVEL_TARGETS } from "./policy";

function pct(current: number, target: number) {
  return target <= 0 ? 100 : Math.round(Math.min(100, (current / target) * 100));
}

export function calculateLevelReadiness(input: {
  proficiencyLevel: number;
  activeTermCount: number;
  masteredTermCount: number;
  completedReadingCount: number;
  activeDaysLast14: number;
}) {
  const currentLevel = Math.min(6, Math.max(1, input.proficiencyLevel));
  const target = LEVEL_TARGETS[currentLevel] ?? LEVEL_TARGETS[5];
  const progress = [
    pct(input.activeTermCount, target.active),
    pct(input.masteredTermCount, target.mastered),
    pct(input.completedReadingCount, target.pieces),
    pct(input.activeDaysLast14, target.days),
  ];
  const targetsMet = input.activeTermCount >= target.active
    && input.masteredTermCount >= target.mastered
    && input.completedReadingCount >= target.pieces
    && input.activeDaysLast14 >= target.days;
  const isMaxLevel = currentLevel >= 6;
  return {
    currentLevel,
    nextLevel: Math.min(6, currentLevel + 1),
    readiness: Math.round(progress.reduce((sum, value) => sum + value, 0) / progress.length),
    isMaxLevel,
    assessmentReady: !isMaxLevel && targetsMet,
  };
}
