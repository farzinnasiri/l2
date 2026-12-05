import type {
  GuidedLearningContextFamily,
  GuidedLearningDifficulty,
  GuidedLearningEvidence,
  GuidedLearningPhase,
  GuidedLearningSupport,
} from "../../../shared/guided-learning/model";

export const GUIDED_LEARNING_SOFT_TURN_TARGET = 12;
export const GUIDED_LEARNING_HARD_TURN_LIMIT = 22;
export const GUIDED_LEARNING_MINIMUM_TURNS = 10;
export const GUIDED_LEARNING_LESSON_SOFT_TURN_TARGET = 18;
export const GUIDED_LEARNING_LESSON_HARD_TURN_LIMIT = 32;
export const GUIDED_LEARNING_LESSON_MINIMUM_TURNS = 12;
export const GUIDED_LEARNING_PRACTICE_SOFT_TURN_TARGET = 10;
export const GUIDED_LEARNING_PRACTICE_HARD_TURN_LIMIT = 20;
export const GUIDED_LEARNING_PRACTICE_MINIMUM_TURNS = 7;
export const GUIDED_LEARNING_MEMORY_MAX_EVIDENCE = 20;
export const GUIDED_LEARNING_MAX_CONFIDENCE_ADJUSTMENT = 0.99;

export function guidedLearningTurnBudget(
  mode: "lesson" | "practice",
  requirementCount: number,
) {
  const requirements = Math.max(1, requirementCount);
  if (mode === "lesson") {
    return {
      minimumAttempts: Math.max(12, 2 * requirements),
      softTarget: Math.max(24, 4 * requirements),
      initialSegmentAllowance: Math.max(48, 6 * requirements),
    };
  }
  return {
    minimumAttempts: Math.max(8, requirements + 2),
    softTarget: Math.max(14, 2 * requirements + 4),
    initialSegmentAllowance: Math.max(28, 4 * requirements + 8),
  };
}

export function guidedLearningSegmentLimit(
  initialSegmentAllowance: number,
  segmentTurnCount: number,
) {
  if (segmentTurnCount < initialSegmentAllowance) return initialSegmentAllowance;
  const extensions = Math.ceil((segmentTurnCount - initialSegmentAllowance + 1) / 12);
  return Math.min(96, initialSegmentAllowance + extensions * 12);
}

export function applyGuidedLearningMemoryAdjustment(input: {
  previousCoverage: number;
  previousConfidence: number;
  coverageGain: number;
  confidenceAdjustment: number;
}) {
  const previousCoverage = Math.max(0, Math.min(1, input.previousCoverage));
  const previousConfidence = Math.max(0, Math.min(1, input.previousConfidence));
  const coverageGain = Math.max(0, Math.min(1, input.coverageGain));
  const confidenceAdjustment = Math.max(
    -GUIDED_LEARNING_MAX_CONFIDENCE_ADJUSTMENT,
    Math.min(GUIDED_LEARNING_MAX_CONFIDENCE_ADJUSTMENT, input.confidenceAdjustment),
  );
  return {
    coverage: Math.max(previousCoverage, Math.min(1, previousCoverage + coverageGain)),
    confidence: Math.max(0, Math.min(1, previousConfidence + confidenceAdjustment)),
    coverageGain,
    confidenceAdjustment,
  };
}

export function initialChallengeLevel(difficulty: GuidedLearningDifficulty) {
  if (difficulty === "simple") return 1;
  if (difficulty === "challenge") return 3;
  return 2;
}

export function requiredIndependentSuccesses(difficulty: GuidedLearningDifficulty) {
  return difficulty === "challenge" ? 3 : 2;
}

export function clampChallengeLevel(current: number, proposed: number) {
  const boundedCurrent = Math.max(1, Math.min(5, Math.round(current)));
  const boundedProposed = Math.max(1, Math.min(5, Math.round(proposed)));
  return Math.max(boundedCurrent - 1, Math.min(boundedCurrent + 1, boundedProposed));
}

export function advanceIndependentEvidence(input: {
  contextFamilies: GuidedLearningContextFamily[];
  evidence: GuidedLearningEvidence;
  contextFamily: GuidedLearningContextFamily;
}) {
  if (input.evidence === "independent") {
    const isFreshContext = !input.contextFamilies.includes(input.contextFamily);
    const contextFamilies = isFreshContext
      ? [...input.contextFamilies, input.contextFamily].slice(-3)
      : input.contextFamilies;
    return {
      independentSuccesses: contextFamilies.length,
      independentContextFamilies: contextFamilies,
    };
  }
  return { independentSuccesses: 0, independentContextFamilies: [] };
}

export function shouldCompleteGuidedLearning(input: {
  difficulty: GuidedLearningDifficulty;
  nextTurnCount: number;
  independentSuccesses: number;
  modelCompleted: boolean;
  minimumTurns?: number;
  hardTurnLimit?: number;
  autoCompleteAtHardLimit?: boolean;
}) {
  if (
    input.autoCompleteAtHardLimit !== false
    && input.nextTurnCount >= (input.hardTurnLimit ?? GUIDED_LEARNING_HARD_TURN_LIMIT)
  ) return true;
  return input.modelCompleted
    && input.nextTurnCount >= (input.minimumTurns ?? GUIDED_LEARNING_MINIMUM_TURNS)
    && input.independentSuccesses >= requiredIndependentSuccesses(input.difficulty);
}

export function normalizePhase(input: {
  current: GuidedLearningPhase;
  proposed: GuidedLearningPhase;
  completed: boolean;
}): GuidedLearningPhase {
  if (input.completed) return "takeaway";
  if (input.proposed === "takeaway") return input.current === "takeaway" ? "use" : input.current;
  return input.proposed;
}

export function supportForEvidence(
  current: GuidedLearningSupport,
  evidence: GuidedLearningEvidence,
): GuidedLearningSupport {
  if (evidence === "struggling") return "high";
  if (evidence === "independent") return current === "high" ? "medium" : "low";
  return current;
}
