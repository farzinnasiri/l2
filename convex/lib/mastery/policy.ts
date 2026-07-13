import type { ExposureChannel, MasteryFamily, TrainingRhythm } from "../../../src/types/mastery";

export const MASTERY_POLICY_VERSION = "mastery_v1";
export const MASTERY_MAX_DAILY_MISSIONS = 8;
export const MASTERY_BASE_LIMITS: Record<TrainingRhythm, number> = {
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

export function baseMissionCount(input: {
  rhythm: TrainingRhythm;
  battery: number;
  daysSinceActivity: number | null;
  previousDeepPulseCompleted: boolean;
}) {
  const recovery = input.battery < RECOVERY_BATTERY_THRESHOLD
    || input.daysSinceActivity === null
    || input.daysSinceActivity >= RECOVERY_INACTIVE_DAYS;
  if (recovery) return { count: 2, recovery: true, pulseConsolidation: false };
  if (input.rhythm === "pulse" && input.previousDeepPulseCompleted) {
    return { count: 2, recovery: false, pulseConsolidation: true };
  }
  return { count: MASTERY_BASE_LIMITS[input.rhythm], recovery: false, pulseConsolidation: false };
}

export function requiredFamilies(input: { rhythm: TrainingRhythm; recovery: boolean }): MasteryFamily[] {
  if (input.recovery) return ["retrieval", "input"];
  if (input.rhythm === "pulse" || input.rhythm === "immersion" || input.rhythm === "flow") {
    return ["retrieval", "input", "production"];
  }
  return ["retrieval", "input"];
}
