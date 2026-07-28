import type { TrainingRhythm } from "../../../src/domains/learning-profile/model";

export type MomentumLevel = "above_baseline" | "near_baseline" | "below_baseline";
export type MomentumDirection = "rising" | "steady" | "falling";

export type LearnerStateSnapshot = {
  learningProfileId: string;
  computedAt: number;
  policyVersion: number;
  baseline: {
    trainingRhythm: TrainingRhythm;
    expectedActiveDaysPer14: number;
    expectedAppointmentsPer14: number;
    targetBattery: number;
    observationDays: number;
  };
  battery: {
    score: number;
    daysSinceActivity: number | null;
  };
  consistency: {
    score: number;
    activeDays: number;
    attendedAppointments: number;
    missedAppointments: number;
    recentAppointmentOutcomes: Array<{
      startAt: number;
      status: "attended" | "missed";
    }>;
  };
  momentum: {
    score: number;
    level: MomentumLevel;
    direction: MomentumDirection;
    returning: boolean;
  };
  lastMeaningfulActivityAt: number | null;
  reasons: string[];
};
