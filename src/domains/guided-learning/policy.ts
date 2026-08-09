import type {
  GuidedLearningContextFamily,
  GuidedLearningDifficulty,
  GuidedLearningEvidence,
  GuidedLearningPhase,
  GuidedLearningSupport,
} from "./model";

export const GUIDED_LEARNING_SOFT_TURN_TARGET = 12;
export const GUIDED_LEARNING_HARD_TURN_LIMIT = 22;
export const GUIDED_LEARNING_MINIMUM_TURNS = 10;
export const GUIDED_LEARNING_MEMORY_MAX_EVIDENCE = 20;
export const GUIDED_LEARNING_MAX_CONFIDENCE_ADJUSTMENT = 0.99;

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
}) {
  if (input.nextTurnCount >= GUIDED_LEARNING_HARD_TURN_LIMIT) return true;
  return input.modelCompleted
    && input.nextTurnCount >= GUIDED_LEARNING_MINIMUM_TURNS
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
