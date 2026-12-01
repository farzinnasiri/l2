import { LEVEL_TARGETS } from "./policy";

export const UNIFIED_READING_BASIS_VERSION = 2;

export type ExaminationProgress = {
  level: number;
  readiness: number;
  evidenceReadiness: number;
};

type ReadinessEvidence = {
  proficiencyLevel: number;
  activeTermCount: number;
  masteredTermCount: number;
  completedReadingCount: number;
  activeDaysLast14: number;
};

function pct(current: number, target: number) {
  return target <= 0 ? 100 : Math.round(Math.min(100, (current / target) * 100));
}

export function calculateLevelReadiness(input: ReadinessEvidence & {
  examinationProgress?: ExaminationProgress;
}) {
  const currentLevel = Math.min(6, Math.max(0, input.proficiencyLevel));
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
  const evidenceReadiness = Math.round(progress.reduce((sum, value) => sum + value, 0) / progress.length);
  const anchor = input.examinationProgress?.level === currentLevel ? input.examinationProgress : undefined;
  return {
    currentLevel,
    nextLevel: Math.min(6, currentLevel + 1),
    readiness: anchor ? Math.max(0, Math.min(100, anchor.readiness + evidenceReadiness - anchor.evidenceReadiness)) : evidenceReadiness,
    isMaxLevel,
    assessmentReady: !isMaxLevel && targetsMet,
  };
}

export function rebaseExaminationProgress(
  evidence: ReadinessEvidence,
  previousCompletedReadingCount: number,
  anchor: ExaminationProgress,
) {
  return {
    readiness: calculateLevelReadiness({
      ...evidence,
      completedReadingCount: previousCompletedReadingCount,
      examinationProgress: anchor,
    }).readiness,
    evidenceReadiness: calculateLevelReadiness(evidence).readiness,
  };
}
