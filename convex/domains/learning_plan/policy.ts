import type { ExposureChannel, TrainingRhythm } from "../../../src/domains/learning-profile/model";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import type { LearningStateMeasures } from "../learner_state/model";

export const LEARNING_PLAN_POLICY_VERSION = "mastery_v4_everyday_1000_activity";
export const LEARNING_PLAN_MAX_PLANNED_ACTIVITIES = 8;
export const LEARNING_PLAN_MAX_DAILY_ACTIVITIES = 9;
export const LEARNING_PLAN_BASE_LIMITS: Record<TrainingRhythm, number> = {
  pulse: 4,
  flow: 3,
  immersion: 5,
};

export const RECOVERY_BATTERY_THRESHOLD = 35;
export const RECOVERY_INACTIVE_DAYS = 3;

export const SCORE_WEIGHTS = {
  need: 30,
  urgency: 25,
  goalFit: 15,
  levelFit: 10,
  variety: 10,
  continuity: 10,
  repetitionPenalty: 20,
} as const;

export const LEVEL_TARGETS: Record<number, { active: number; mastered: number; pieces: number; days: number }> = {
  1: { active: 30, mastered: 10, pieces: 5, days: 4 },
  2: { active: 100, mastered: 35, pieces: 12, days: 7 },
  3: { active: 220, mastered: 90, pieces: 24, days: 9 },
  4: { active: 420, mastered: 180, pieces: 42, days: 10 },
  5: { active: 700, mastered: 320, pieces: 70, days: 11 },
};

export function defaultRhythm(value?: TrainingRhythm): TrainingRhythm {
  return value ?? "flow";
}

export function defaultExposure(value?: ExposureChannel[]): ExposureChannel[] {
  return value?.length ? value : ["l2_only"];
}

export function baseActivityCount(input: {
  trainingRhythm: TrainingRhythm;
  learning: LearningStateMeasures;
  previousDeepPulseCompleted: boolean;
}) {
  const recovery = input.learning.battery.score < RECOVERY_BATTERY_THRESHOLD
    || input.learning.battery.daysSinceActivity === null
    || input.learning.battery.daysSinceActivity >= RECOVERY_INACTIVE_DAYS
    || (
      input.learning.momentum.level === "below_baseline"
      && input.learning.momentum.direction === "falling"
    );
  if (recovery) return { count: 2, recovery: true, pulseConsolidation: false };
  if (input.trainingRhythm === "pulse" && input.previousDeepPulseCompleted) {
    return { count: 2, recovery: false, pulseConsolidation: true };
  }
  return { count: LEARNING_PLAN_BASE_LIMITS[input.trainingRhythm], recovery: false, pulseConsolidation: false };
}

export function requiredFamilies(input: { trainingRhythm: TrainingRhythm; recovery: boolean }): ActivityFamily[] {
  if (input.recovery) return ["retrieval", "input"];
  if (input.trainingRhythm === "pulse" || input.trainingRhythm === "immersion" || input.trainingRhythm === "flow") {
    return ["retrieval", "input", "production"];
  }
  return ["retrieval", "input"];
}
