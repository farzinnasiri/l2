import type { TrainingRhythm } from "../../../src/domains/learning-profile/model";

export type MomentumLevel = "above_baseline" | "near_baseline" | "below_baseline";
export type MomentumDirection = "rising" | "steady" | "falling";

export type LearningStateMeasures = {
  battery: {
    score: number;
    daysSinceActivity: number | null;
  };
  consistency: {
    score: number;
    activeDays: number;
  };
  momentum: {
    score: number;
    level: MomentumLevel;
    direction: MomentumDirection;
    returning: boolean;
  };
  lastMeaningfulActivityAt: number | null;
};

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
  battery: LearningStateMeasures["battery"];
  consistency: LearningStateMeasures["consistency"];
  momentum: LearningStateMeasures["momentum"];
  scheduleFit: {
    score: number | null;
    observedAppointments: number;
    attendedAppointments: number;
    missedAppointments: number;
    consecutiveMisses: number;
    observedDays: number;
    missedDays: number;
    recentAppointmentOutcomes: Array<{
      startAt: number;
      weekday: number;
      startMinute: number;
      status: "attended" | "missed";
    }>;
  };
  lastMeaningfulActivityAt: number | null;
  reasons: string[];
};
