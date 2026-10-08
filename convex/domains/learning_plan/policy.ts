import type { ExposureChannel, TrainingRhythm } from "../../../src/domains/learning-profile/model";
import type { ActivityFamily } from "../../../src/domains/learning-plan/model";
import type { LearningStateMeasures } from "../learner_state/model";

export const LEARNING_PLAN_POLICY_VERSION = "learning_plan_v6_guided_progression";
export const LEARNING_PLAN_MAX_PLANNED_ACTIVITIES = 8;
export const LEARNING_PLAN_MAX_DAILY_ACTIVITIES = 10;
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
  contextFit: 15,
  levelFit: 10,
  variety: 2,
  continuity: 10,
  preferenceFit: 8,
  coverageDebt: 12,
  exploration: 10,
  repetitionPenalty: 2,
} as const;

export const LEVEL_TARGETS: Record<number, { active: number; mastered: number; pieces: number; days: number }> = {
  0: { active: 10, mastered: 3, pieces: 2, days: 2 },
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
  activeDaysLast14?: number;
  averageCreditsPerActiveDay?: number;
  fixedCommitmentCount?: number;
  repairCoverageDue?: boolean;
}) {
  const averageCredits = input.averageCreditsPerActiveDay ?? 0;
  const activeDays = input.activeDaysLast14 ?? 0;
  const highDepth = averageCredits >= 5;
  const shallow = activeDays === 0 || averageCredits < 3;
  const recovery = input.learning.battery.daysSinceActivity === null
    || (input.learning.battery.score < RECOVERY_BATTERY_THRESHOLD && shallow)
    || (
      input.learning.battery.daysSinceActivity >= RECOVERY_INACTIVE_DAYS
      && !(activeDays <= 3 && highDepth)
    )
    || (
      input.learning.momentum.level === "below_baseline"
      && input.learning.momentum.direction === "falling"
      && shallow
    );
  const fixedCommitmentCount = input.fixedCommitmentCount ?? 0;
  if (recovery) return {
    count: Math.max(0, 2 - fixedCommitmentCount),
    recovery: true,
    pulseConsolidation: false,
  };
  if (input.trainingRhythm === "pulse" && input.previousDeepPulseCompleted) {
    return {
      count: Math.max(0, 3 - fixedCommitmentCount),
      recovery: false,
      pulseConsolidation: true,
    };
  }
  const earnedDepth = activeDays >= 4
    && averageCredits >= 5
    && input.learning.battery.score >= 70
    ? 1
    : 0;
  const total = Math.min(
    5,
    LEARNING_PLAN_BASE_LIMITS[input.trainingRhythm]
      + earnedDepth
      + (input.repairCoverageDue ? 1 : 0),
  );
  return {
    count: Math.max(0, total - fixedCommitmentCount),
    recovery: false,
    pulseConsolidation: false,
  };
}

export function requiredFamilies(input: {
  recovery: boolean;
  fixedCommitmentFamilies?: ActivityFamily[];
  recentFamilyCompletions?: Partial<Record<ActivityFamily, number>>;
  repairCoverageDue?: boolean;
}): ActivityFamily[] {
  const fixed = new Set(input.fixedCommitmentFamilies ?? []);
  const recent = input.recentFamilyCompletions ?? {};
  const required: ActivityFamily[] = input.recovery
    ? ["retrieval", "input"]
    : ["retrieval", "input", "production"];
  if (!input.recovery && input.repairCoverageDue) required.push("repair");
  return required
    .filter((family) => !fixed.has(family))
    .sort((left, right) => (recent[left] ?? 0) - (recent[right] ?? 0));
}
