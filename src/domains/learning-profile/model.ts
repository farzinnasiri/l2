import type { Id } from "../../../convex/_generated/dataModel";

export type LearningProfileSetupStatus = "completed" | "pending_setup";

export interface Learner {
  displayName: string;
  birthYear: number;
  timezoneOffsetMinutes?: number;
  introWalkthroughStatus?: "completed" | "skipped" | null;
}

export interface LearningProfile {
  learningProfileId: Id<"learningProfiles">;
  learningLanguage: string;
  proficiencyLevel: number;
  interestAreas: string[];
  interests: string[];
  coachStyle: number;
  learningGoals: number[];
  trainingRhythm: "pulse" | "flow" | "immersion";
  exposureChannels: Array<
    "l2_only" | "media" | "people" | "work_study" | "local_environment"
  >;
  setupStatus: LearningProfileSetupStatus;
  commitmentCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Account and language-profile values edited by the setup workflow. */
export type LearningProfileSetupDraft = Learner & LearningProfile;
