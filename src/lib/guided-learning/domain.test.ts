import { describe, expect, it } from "vitest";
import {
  GUIDED_LEARNING_HARD_TURN_LIMIT,
  advanceIndependentEvidence,
  clampChallengeLevel,
  initialChallengeLevel,
  normalizePhase,
  shouldCompleteGuidedLearning,
  supportForEvidence,
} from "./domain";
import { LEARNING_TARGET_CATEGORIES, customLearningTarget, findLearningTarget } from "@/lib/learning-targets/catalog";

describe("guided learning domain", () => {
  it("provides a broad categorized catalog with stable target ids", () => {
    expect(LEARNING_TARGET_CATEGORIES.length).toBeGreaterThanOrEqual(6);
    expect(LEARNING_TARGET_CATEGORIES.every((category) => category.targets.length >= 5)).toBe(true);
    expect(findLearningTarget("clock_time")?.categoryId).toBe("time");
    expect(customLearningTarget("football scores").label).toBe("football scores");
  });

  it("starts difficulty at distinct challenge levels", () => {
    expect(initialChallengeLevel("simple")).toBe(1);
    expect(initialChallengeLevel("adaptive")).toBe(2);
    expect(initialChallengeLevel("challenge")).toBe(3);
  });

  it("changes challenge gradually rather than accepting model jumps", () => {
    expect(clampChallengeLevel(2, 5)).toBe(3);
    expect(clampChallengeLevel(4, 1)).toBe(3);
    expect(clampChallengeLevel(1, 0)).toBe(1);
  });

  it("requires repeated independent evidence before normal completion", () => {
    expect(shouldCompleteGuidedLearning({ difficulty: "adaptive", nextTurnCount: 6, independentSuccesses: 1, modelCompleted: true })).toBe(false);
    expect(shouldCompleteGuidedLearning({ difficulty: "adaptive", nextTurnCount: 6, independentSuccesses: 2, modelCompleted: true })).toBe(true);
    expect(shouldCompleteGuidedLearning({ difficulty: "challenge", nextTurnCount: 6, independentSuccesses: 2, modelCompleted: true })).toBe(false);
  });

  it("forces a takeaway at the hard cap", () => {
    expect(shouldCompleteGuidedLearning({ difficulty: "challenge", nextTurnCount: GUIDED_LEARNING_HARD_TURN_LIMIT, independentSuccesses: 0, modelCompleted: false })).toBe(true);
    expect(normalizePhase({ current: "try", proposed: "try", completed: true })).toBe("takeaway");
    expect(normalizePhase({ current: "try", proposed: "takeaway", completed: false })).toBe("try");
  });

  it("raises support after struggle and fades it after independent success", () => {
    expect(supportForEvidence("low", "struggling")).toBe("high");
    expect(supportForEvidence("high", "independent")).toBe("medium");
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction", "travel"], evidence: "struggling", contextFamily: "work" })).toEqual({ independentSuccesses: 0, independentContextFamilies: [] });
  });

  it("counts only consecutive independent evidence from fresh contexts", () => {
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction"], evidence: "independent", contextFamily: "transaction" }).independentSuccesses).toBe(1);
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction"], evidence: "independent", contextFamily: "travel" })).toEqual({ independentSuccesses: 2, independentContextFamilies: ["transaction", "travel"] });
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction", "travel"], evidence: "independent", contextFamily: "transaction" }).independentSuccesses).toBe(2);
    expect(advanceIndependentEvidence({ contextFamilies: ["transaction", "travel"], evidence: "not_assessed", contextFamily: "other" }).independentSuccesses).toBe(0);
  });
});
