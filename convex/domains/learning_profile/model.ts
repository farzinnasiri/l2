import type { Id } from "../../_generated/dataModel";
import type { DesiredLanguageSelf } from "../../../shared/learning-profile/desired_language_self_catalog";
import type { ExposureChannel, LearningProfileSetupStatus, TrainingRhythm } from "../../../shared/learning-profile/profile_options";

export type { ExposureChannel, LearningProfileSetupStatus, TrainingRhythm };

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
