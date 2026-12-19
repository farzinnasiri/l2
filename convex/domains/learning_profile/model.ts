import type { ExposureChannel, LearningProfileSetupStatus, TrainingRhythm } from "../../../shared/learning-profile/profile_options";

export type { ExposureChannel, LearningProfileSetupStatus, TrainingRhythm };

export interface Learner {
  displayName: string;
  birthYear: number;
  timezoneOffsetMinutes?: number;
}

