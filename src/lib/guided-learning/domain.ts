import type {
  GuidedLearningContextFamily,
  GuidedLearningDifficulty,
  GuidedLearningEvidence,
  GuidedLearningPhase,
  GuidedLearningSupport,
} from "./types";

export const GUIDED_LEARNING_SOFT_TURN_TARGET = 12;
export const GUIDED_LEARNING_HARD_TURN_LIMIT = 22;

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
    && input.nextTurnCount >= 5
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
