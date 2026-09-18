import type { LearningTarget, LearningTargetStrategy } from "@/domains/guided-learning/learning-target";
import type {
  GuidedLearningCompletionProposal,
  GuidedLearningAssistance,
  GuidedLearningAudioEvidence,
  GuidedLearningInputMode,
  GuidedLearningMode,
  GuidedLearningRequirementAssessment,
  GuidedLearningTask,
  GuidedLearningTopic,
} from "@/domains/guided-learning/topic";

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
  mode?: GuidedLearningMode;
  topic?: GuidedLearningTopic;
  practiceSlotId?: string | null;
  attemptNumber?: number;
};

export type GuidedLearningTurnInput = {
  inputMode: GuidedLearningInputMode;
  assistance: GuidedLearningAssistance[];
  audioEvidence: GuidedLearningAudioEvidence[];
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
  assessments?: GuidedLearningRequirementAssessment[];
  nextTask?: GuidedLearningTask | null;
  nextGoal: string;
  completed: boolean;
  completionProposal?: GuidedLearningCompletionProposal;
};

export type GuidedLearningReview = {
  score: number | null;
  verdict: string;
  verdictEnglish?: string;
  nextStep: string;
  nextStepEnglish?: string;
  passed?: boolean;
  kind?: "lesson" | "practice";
  assessable?: boolean;
  coverage?: Array<{
    requirementId: string;
    taught: boolean;
    attempted: boolean;
    understoodWithSupport: boolean;
    independentSuccess: boolean;
  }>;
};

export type GuidedLearningMemoryContext = {
  coverage: number;
  confidence: number;
  evidence: string[];
};

export type GuidedLearningLessonReminder = {
  summary: string;
  keyPoints: Array<{ rule: string; example: string; english: string }>;
  remainingDifficulties: string[];
};

export type GuidedLearningPracticeReminder = {
  score: number | null;
  passed: boolean;
  repairRequirementIds: string[];
  nextStep: string;
};
