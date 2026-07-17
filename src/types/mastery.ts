export type TrainingRhythm = "pulse" | "flow" | "immersion";

export type ExposureChannel =
  | "l2_only"
  | "media"
  | "people"
  | "work_study"
  | "local_environment";

export type MasteryFamily = "retrieval" | "input" | "production" | "repair" | "capture";
export type MasteryMissionStatus = "pending" | "in_progress" | "completed" | "replaced" | "blocked";
export type MasteryMissionAvailability = "anytime" | "coach_window";

export type PracticeMissionLaunch = {
  kind: "practice";
  mode: "smart" | "newest" | "hardest" | "random";
  size: 5 | 10;
  sessionPurpose: string;
};

export type DigestMissionLaunch = {
  kind: "digest";
  digestItemId: string;
};

export type ReadingMissionLaunch = {
  kind: "reading_lab";
  format: "essay" | "article" | "dialogue" | "letter";
  topic: string;
  topicSource: "interest" | "adjacent" | "custom" | "surprise";
  domainId?: string;
  length: "short" | "medium" | "long";
  difficulty: "simple" | "adaptive" | "challenge";
};

export type RoleplayMissionLaunch = {
  kind: "roleplay";
  situation: string;
  difficulty: "simple" | "adaptive" | "challenge";
  pressure: "gentle" | "realistic" | "chaotic";
  castMode: "one" | "multi" | "moving";
};

export type GuidedLearningMissionLaunch = {
  kind: "guided_learning";
  target: {
    id: string;
    categoryId: string;
    label: string;
    outcome: string;
    strategy: "systems" | "communication";
  };
  difficulty: "simple" | "adaptive" | "challenge";
};

export type CaptureMissionLaunch = {
  kind: "capture";
  targetCount: number;
  domainId?: string;
};

export type MasteryLaunch =
  | PracticeMissionLaunch
  | DigestMissionLaunch
  | ReadingMissionLaunch
  | RoleplayMissionLaunch
  | GuidedLearningMissionLaunch
  | CaptureMissionLaunch;

export type MasteryCriterion = {
  id: "active" | "mastered" | "reading" | "rhythm";
  label: string;
  current: number;
  target: number;
  unit: string;
  progress: number;
  met: boolean;
};
