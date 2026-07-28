import type { Doc } from "../../_generated/dataModel";
import type { TrainingRhythm } from "../../../src/domains/learning-profile/model";
import type { LearningPlanState } from "../learning_plan/state";
import type { LearnerStateSnapshot, MomentumDirection, MomentumLevel } from "./model";

export const LEARNER_STATE_POLICY = {
  version: 1,
  directionWindowDays: 7,
  recentReturnDays: 3,
  directionScaleFloor: 6,
  directionChangeThreshold: 0.25,
  recencyPenaltyPerDay: 12,
  weights: {
    battery: 0.45,
    consistency: 0.35,
    recency: 0.2,
  },
  levelDelta: {
    above: 10,
    below: -15,
  },
  rhythmBaselines: {
    pulse: { expectedActiveDaysPer14: 4, targetBattery: 45 },
    flow: { expectedActiveDaysPer14: 6, targetBattery: 60 },
    immersion: { expectedActiveDaysPer14: 10, targetBattery: 75 },
  } satisfies Record<TrainingRhythm, {
    expectedActiveDaysPer14: number;
    targetBattery: number;
  }>,
} as const;

function boundedRatio(actual: number, expected: number) {
  if (expected <= 0) return 1;
  return Math.min(1, actual / expected);
}

function momentumDirection(dailyCredits: number[]): MomentumDirection {
  const window = LEARNER_STATE_POLICY.directionWindowDays;
  const previous = dailyCredits.slice(0, window).reduce((sum, value) => sum + value, 0);
  const current = dailyCredits.slice(-window).reduce((sum, value) => sum + value, 0);
  const scale = Math.max(LEARNER_STATE_POLICY.directionScaleFloor, previous);
  const change = (current - previous) / scale;
  if (change >= LEARNER_STATE_POLICY.directionChangeThreshold) return "rising";
  if (change <= -LEARNER_STATE_POLICY.directionChangeThreshold) return "falling";
  return "steady";
}

function momentumLevel(score: number, target: number): MomentumLevel {
  const delta = score - target;
  if (delta >= LEARNER_STATE_POLICY.levelDelta.above) return "above_baseline";
  if (delta <= LEARNER_STATE_POLICY.levelDelta.below) return "below_baseline";
  return "near_baseline";
}

export function deriveLearnerState(input: {
  learningProfileId: string;
  computedAt: number;
  profileCreatedAt: number;
  state: LearningPlanState;
  schedule: Doc<"coachSchedules"> | null;
  appointments: Doc<"coachAppointmentOccurrences">[];
}): LearnerStateSnapshot {
  const baseline = LEARNER_STATE_POLICY.rhythmBaselines[input.state.trainingRhythm];
  const outcomes = input.appointments
    .filter((appointment) => appointment.status === "attended" || appointment.status === "missed")
    .sort((left, right) => right.startAt - left.startAt);
  const attendedAppointments = outcomes.filter((appointment) => appointment.status === "attended").length;
  const missedAppointments = outcomes.filter((appointment) => appointment.status === "missed").length;
  const expectedAppointmentsPer14 = (input.schedule?.weeklySlots.length ?? 0) * 2;
  const activityConsistency = boundedRatio(input.state.activeDaysLast14, baseline.expectedActiveDaysPer14);
  const appointmentConsistency = outcomes.length > 0
    ? attendedAppointments / outcomes.length
    : activityConsistency;
  const consistencyScore = Math.round((activityConsistency * 0.7 + appointmentConsistency * 0.3) * 100);
  const recencyScore = input.state.daysSinceActivity === null
    ? 0
    : Math.max(0, 100 - input.state.daysSinceActivity * LEARNER_STATE_POLICY.recencyPenaltyPerDay);
  const score = Math.round(
    input.state.languageBattery * LEARNER_STATE_POLICY.weights.battery
      + consistencyScore * LEARNER_STATE_POLICY.weights.consistency
      + recencyScore * LEARNER_STATE_POLICY.weights.recency,
  );
  const direction = momentumDirection(input.state.dailyActivityCredits);
  const previousWeekWasQuiet = input.state.dailyActivityCredits
    .slice(0, LEARNER_STATE_POLICY.directionWindowDays)
    .every((value) => value === 0);
  const recentLearningReturn = input.state.dailyActivityCredits
    .slice(-LEARNER_STATE_POLICY.recentReturnDays)
    .some((value) => value > 0);
  const latestAttendedAt = Math.max(
    0,
    ...outcomes
      .filter((appointment) => appointment.status === "attended")
      .map((appointment) => appointment.arrivedAt ?? appointment.startAt),
  );
  const recentAppointmentReturn = latestAttendedAt >= input.computedAt
    - LEARNER_STATE_POLICY.recentReturnDays * 86_400_000;
  const lastMeaningfulActivityAt = Math.max(
    input.state.lastMeaningfulActivityAt ?? 0,
    latestAttendedAt,
  ) || null;
  const level = momentumLevel(score, baseline.targetBattery);
  const reasons = [
    `${input.state.activeDaysLast14} active days against a ${baseline.expectedActiveDaysPer14}-day baseline`,
    outcomes.length > 0
      ? `${attendedAppointments} attended and ${missedAppointments} missed recent appointments`
      : "no recent appointment outcomes",
    input.state.daysSinceActivity === null
      ? "no meaningful activity in the recent window"
      : `last meaningful activity ${input.state.daysSinceActivity} day${input.state.daysSinceActivity === 1 ? "" : "s"} ago`,
  ];

  return {
    learningProfileId: input.learningProfileId,
    computedAt: input.computedAt,
    policyVersion: LEARNER_STATE_POLICY.version,
    baseline: {
      trainingRhythm: input.state.trainingRhythm,
      expectedActiveDaysPer14: baseline.expectedActiveDaysPer14,
      expectedAppointmentsPer14,
      targetBattery: baseline.targetBattery,
      observationDays: Math.max(0, Math.floor((input.computedAt - input.profileCreatedAt) / 86_400_000)),
    },
    battery: {
      score: input.state.languageBattery,
      daysSinceActivity: input.state.daysSinceActivity,
    },
    consistency: {
      score: consistencyScore,
      activeDays: input.state.activeDaysLast14,
      attendedAppointments,
      missedAppointments,
      recentAppointmentOutcomes: outcomes.map((appointment) => ({
        startAt: appointment.startAt,
        status: appointment.status as "attended" | "missed",
      })),
    },
    momentum: {
      score,
      level,
      direction,
      returning: previousWeekWasQuiet && (recentLearningReturn || recentAppointmentReturn),
    },
    lastMeaningfulActivityAt,
    reasons,
  };
}
