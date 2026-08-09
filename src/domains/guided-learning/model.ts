import type { LearningTarget, LearningTargetStrategy } from "@/domains/guided-learning/learning-target";

export type { LearningTarget } from "@/domains/guided-learning/learning-target";

export type GuidedLearningDifficulty = "simple" | "adaptive" | "challenge";
export type GuidedLearningStrategy = LearningTargetStrategy;
export type GuidedLearningPhase = "check" | "show" | "try" | "use" | "takeaway";
export type GuidedLearningSupport = "high" | "medium" | "low";
export type GuidedLearningEvidence = "not_assessed" | "struggling" | "supported" | "independent";
export type GuidedLearningContextFamily = "transaction" | "schedule" | "personal" | "work" | "travel" | "social" | "service" | "narrative" | "instruction" | "comparison" | "other";

export type GuidedLearningRequest = {
  target: LearningTarget;
  difficulty: GuidedLearningDifficulty;
  language: string;
};

export type GuidedLearningTurn = {
  message: string;
  phase: GuidedLearningPhase;
  support: GuidedLearningSupport;
  challengeLevel: number;
  evidence: {
    result: GuidedLearningEvidence;
    observation: string;
    contextKey: string;
    contextFamily: GuidedLearningContextFamily;
  };
  nextGoal: string;
  completed: boolean;
};

export type GuidedLearningReview = {
  score: number;
  verdict: string;
  nextStep: string;
};

export type GuidedLearningMemoryContext = {
  coverage: number;
  confidence: number;
  evidence: string[];
};
