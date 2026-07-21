import type { ExposureChannel, TrainingRhythm } from "../../../src/domains/learning-profile/model";

export type LearningPlanState = {
  userId: string;
  learningLanguage: string;
  localDate: string;
  timeZone: string;
  proficiencyLevel: number;
  learningGoals: number[];
  interestAreas: string[];
  trainingRhythm: TrainingRhythm;
  exposureChannels: ExposureChannel[];
  languageBattery: number;
  heatmap: number[];
  daysSinceActivity: number | null;
  activeDaysLast14: number;
  totalTermCount: number;
  activeTermCount: number;
  masteredTermCount: number;
  overdueTerms: number;
  freshTerms: number;
  hardTerms: number;
  completedReadingCount: number;
  unreadReadings: Array<{ id: string; title: string; topic: string }>;
  consumedReadingCount: number;
  reviewedRoleplayCount: number;
  daysSinceInput: number | null;
  daysSinceProduction: number | null;
  learningFocuses: Array<{ id: string; title: string; detail: string; count: number }>;
  recentActivityIds: string[];
  previousDeepPulseCompleted: boolean;
  outsideInput: {
    durationMinutes: number;
    effectiveMinutes: number;
    targetEffectiveMinutes: number;
    suggestedMinutes: number;
    entryCount: number;
  };
};
