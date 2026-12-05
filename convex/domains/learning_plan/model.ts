import type { Id } from "../../_generated/dataModel";
import type { RoleplayLaunchSpec } from "../../../shared/roleplay/model";
import type {
  SceneDescriptionComplexity,
  SceneDescriptionDifficulty,
} from "../../../shared/scene-description/model";
import type { GuidedLearningSelectionInput } from "../../../shared/guided-learning/topic";

export type ActivityFamily = "retrieval" | "input" | "production" | "repair" | "capture";
export type LearningActivityStatus = "pending" | "in_progress" | "completed" | "replaced" | "blocked";
export type LearningActivityAvailability = "anytime" | "coach_window";

export type PracticeActivityLaunch = {
  kind: "practice";
  mode: "smart" | "newest" | "hardest" | "random";
  scope?: "all" | "everyday_1000";
  size: 5 | 10;
  sessionPurpose: string;
  /** A lock-in's Words part practises exactly these Terms. */
  termIds?: import("../../_generated/dataModel").Id<"terms">[];
};

export type DailyDeliveryActivityLaunch = {
  kind: "reading";
  readingId: string;
};

export type ReadingActivityLaunch = {
  kind: "reading_lab";
  format: "essay" | "article" | "dialogue" | "letter";
  topic: string;
  topicSource: "interest" | "adjacent" | "custom" | "surprise";
  interestAreaId?: string;
  length: "short" | "medium" | "long";
  difficulty: "simple" | "adaptive" | "challenge";
};

export type RoleplayActivityLaunch = RoleplayLaunchSpec & {
  kind: "roleplay";
  channel?: "in_person" | "text_messages" | "call";
  /** A lock-in roleplay is scored against its Challenge step's criterion. */
  exerciseRef?: {
    challengeKey?: string;
    agreementId?: Id<"planAgreements">;
    edition?: number;
    outcomeKey: string;
    criterionKey: string;
    variantKey: string;
    rubricVersion: number;
  };
  briefGoals?: string[];
};

export type GuidedLearningActivityLaunch = {
  kind: "guided_learning";
  target: {
    id: string;
    categoryId: string;
    label: string;
    outcome: string;
    strategy: "systems" | "communication";
  };
  difficulty: "simple" | "adaptive" | "challenge";
  selection?: GuidedLearningSelectionInput;
};

export type SceneDescriptionActivityLaunch = {
  kind: "scene_description";
  topic: string;
  difficulty: SceneDescriptionDifficulty;
  complexity: SceneDescriptionComplexity;
};

export type CaptureActivityLaunch = {
  kind: "capture";
  targetCount: number;
  interestAreaId?: string;
};

export type SpeakingActivityLaunch = {
  kind: "speaking";
  topic: string | null;
  communicationAim: string;
  plannedSeconds: 180 | 300;
};

export type LearningActivityLaunch =
  | { kind: "catch_up"; journeyId: string } // retired Catch-up Journey rows
  | { kind: "challenge_exam"; challengeKey: string; edition: number; stepKey: string }
  | PracticeActivityLaunch
  | DailyDeliveryActivityLaunch
  | ReadingActivityLaunch
  | RoleplayActivityLaunch
  | GuidedLearningActivityLaunch
  | SceneDescriptionActivityLaunch
  | SpeakingActivityLaunch
  | CaptureActivityLaunch;
