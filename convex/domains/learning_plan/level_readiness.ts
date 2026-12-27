import { levelBandId, overallLevelScore, type LearnerLevel } from "../../../shared/learning-profile/learner_level";
import { LEVEL_TARGETS } from "./policy";

type ReadinessEvidence = {
  activeTermCount: number;
  masteredTermCount: number;
  completedReadingCount: number;
  activeDaysLast14: number;
};

function pct(current: number, target: number) {
  return target <= 0 ? 100 : Math.min(100, (current / target) * 100);
}

export function evidenceReadiness(band: number, evidence: ReadinessEvidence) {
  return levelEvidence(band, evidence).readiness;
}

function levelEvidence(band: number, input: ReadinessEvidence) {
  const target = LEVEL_TARGETS[band] ?? LEVEL_TARGETS[5];
  const progress = [
    pct(input.activeTermCount, target.active),
    pct(input.masteredTermCount, target.mastered),
    pct(input.completedReadingCount, target.pieces),
    pct(input.activeDaysLast14, target.days),
  ];
  return {
    readiness: Math.round(progress.reduce((sum, value) => sum + value, 0) / progress.length),
    targetsMet: progress.every((value) => value >= 100),
  };
}

export function calculateLevelReadiness(input: ReadinessEvidence & {
  level: LearnerLevel & { evidenceReadiness: number };
}) {
  const measured = overallLevelScore(input.level);
  const currentLevel = levelBandId(measured);
  const evidence = levelEvidence(currentLevel, input);
  const isMaxLevel = currentLevel >= 6;
  const readiness = Math.max(0, Math.min(100, measured % 100 + evidence.readiness - input.level.evidenceReadiness));
  return {
    currentLevel,
    nextLevel: Math.min(6, currentLevel + 1),
    readiness,
    score: currentLevel * 100 + Math.min(99, readiness),
    isMaxLevel,
    assessmentReady: !isMaxLevel && evidence.targetsMet,
  };
}
