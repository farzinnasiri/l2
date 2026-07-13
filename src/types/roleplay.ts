import type { LearningTarget } from "@/lib/learning-targets/types";

export type RoleplayPressure = "gentle" | "realistic" | "chaotic";
export type RoleplayDifficulty = "simple" | "adaptive" | "challenge";
export type RoleplayCastMode = "one" | "multi" | "moving";
export type RoleplayStatus = "draft" | "ready" | "active" | "completed" | "failed";

export type RoleplayLearningFocus = LearningTarget;

export type RoleplayCharacter = {
  id: string;
  name: string;
  role: string;
  personality: string;
  privateContext?: string;
  motivation?: string;
  relationshipToParticipant?: string;
  conversationalHabits?: string;
  bigFive?: {
    openness: number;
    conscientiousness: number;
    extraversion: number;
    agreeableness: number;
    neuroticism: number;
  };
  speakingStyle: string;
};

export type RoleplayScene = {
  index: number;
  title: string;
  objective: string;
  setup: string;
  setupTranslation?: string;
  successCriteria: string[];
};

export type RoleplayScenario = {
  title: string;
  setting: string;
  participantRole?: string;
  learnerRole?: string;
  worldContext?: string;
  participantContext?: string;
  relationshipContext?: string;
  stakes?: string;
  objective: string;
  pressure: RoleplayPressure;
  castMode: RoleplayCastMode;
  characters: RoleplayCharacter[];
  scenes: RoleplayScene[];
  keyPhrases: string[];
  opener: {
    speakerName: string;
    content: string;
    translation?: string;
  };
  maxTurns: number;
  turnTimeLimitSeconds: number;
};

export type RoleplayRequest = {
  situation: string;
  learningFocus?: RoleplayLearningFocus;
  pressure: RoleplayPressure;
  difficulty?: RoleplayDifficulty;
  castMode: RoleplayCastMode;
  language: string;
};

export type RoleplayReviewCriterion = {
  id: "comprehension" | "response" | "expression";
  label: string;
  score: number;
  rationale: string;
  rationaleTranslation?: string;
  evidence: string;
};

export type RoleplayReviewTermCandidate = {
  term: string;
  meaning: string;
  contextPhrase?: string;
};

export type RoleplayReviewNextAction = {
  title: string;
  detail?: string;
  count: number;
};

export type RoleplayPaceBand = "fluid" | "on_pace" | "deliberate" | "stalled";

export type RoleplayResponseTiming = {
  wallMs: number;
  activeMs: number;
  targetMs: number;
  systemWaitMs: number;
  usedCoach: boolean;
  usedTranslation: boolean;
  algorithmVersion: "pace_v1";
};

export type RoleplayReviewPace = {
  eligibleTurns: number;
  onPaceTurns: number;
  medianActiveMs: number;
  medianTargetMs: number;
  medianRatio: number;
  turns: Array<{
    turnIndex: number;
    activeMs: number;
    targetMs: number;
    ratio: number;
    band: RoleplayPaceBand;
    assisted: boolean;
  }>;
};

export type RoleplayReview = {
  summary: string;
  survived: boolean;
  score: number;
  criteria: RoleplayReviewCriterion[];
  strengths: string[];
  weakPoints: string[];
  suggestedDrills: string[];
  understood?: string[];
  missed?: string[];
  bestProducedPhrase?: string;
  repairMoment?: string;
  priority?: string;
  retryDrill?: string;
  pace?: RoleplayReviewPace;
  termCandidates?: RoleplayReviewTermCandidate[];
  nextActions?: RoleplayReviewNextAction[];
};

export type RoleplayMessageRole = "user" | "npc" | "scene";
export type RoleplayCoachMessageRole = "user" | "coach";

export type RoleplayDisplayMessage = {
  id: string;
  role: RoleplayMessageRole;
  speakerName?: string;
  content: string;
  translation?: string;
  sceneIndex: number;
  turnIndex: number;
  paceTargetMs?: number;
  responseTiming?: RoleplayResponseTiming;
  createdAt: Date;
};

export type RoleplayCoachDisplayMessage = {
  id: string;
  role: RoleplayCoachMessageRole;
  content: string;
  toolType?: string;
  helpedBeforeTurnIndex?: number;
  createdAt: Date;
};
