import type { Id } from "../../../convex/_generated/dataModel";
import type { DesiredLanguageSelf } from "@/domains/learning-profile/desired-language-self";

export type LearningProfileSetupStatus = "completed" | "pending_setup";

export type TrainingRhythm = "pulse" | "flow" | "immersion";

export type ExposureChannel =
  | "l2_only"
  | "media"
  | "people"
  | "work_study"
  | "local_environment";

export interface Learner {
  displayName: string;
  birthYear: number;
  timezoneOffsetMinutes?: number;
}

export interface LearningProfile {
  learningProfileId: Id<"learningProfiles">;
  learningLanguage: string;
  proficiencyLevel: number;
  interestAreas: string[];
  interests: string[];
  coachStyle: number;
  desiredLanguageSelf: DesiredLanguageSelf;
  languageArchetype?: string | null;
  trainingRhythm: TrainingRhythm;
  exposureChannels: ExposureChannel[];
  setupStatus: LearningProfileSetupStatus;
  commitmentCompleted: boolean;
  voice?: string;
  speed?: string;
  createdAt: number;
  updatedAt: number;
}

/** Account and language-profile values edited by the setup workflow. */
export type LearningProfileSetupDraft = Learner & LearningProfile;
