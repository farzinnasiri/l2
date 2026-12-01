import { FEATURES } from "../../../src/constants/features";
import type { Doc } from "../../_generated/dataModel";
import type { TrainingRhythm } from "../../../src/domains/learning-profile/model";
import type { LearningPlanState } from "../learning_plan/state";
import type {
  LearnerStateSnapshot,
  LearningStateMeasures,
  MomentumDirection,
  MomentumLevel,
} from "./model";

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

export function momentumDirection(dailyCredits: number[]): MomentumDirection {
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

export type LearningMeasureInput = {
  trainingRhythm: TrainingRhythm;
  languageBattery: number;
  dailyActivityCredits: number[];
  daysSinceActivity: number | null;
  activeDaysLast14: number;
  lastMeaningfulActivityAt: number | null;
};

export function deriveLearningMeasures(state: LearningMeasureInput): LearningStateMeasures {
  const baseline = LEARNER_STATE_POLICY.rhythmBaselines[state.trainingRhythm];
  const consistencyScore = Math.round(
    boundedRatio(state.activeDaysLast14, baseline.expectedActiveDaysPer14) * 100,
  );
  const recencyScore = state.daysSinceActivity === null
    ? 0
    : Math.max(0, 100 - state.daysSinceActivity * LEARNER_STATE_POLICY.recencyPenaltyPerDay);
  const score = Math.round(
    state.languageBattery * LEARNER_STATE_POLICY.weights.battery
      + consistencyScore * LEARNER_STATE_POLICY.weights.consistency
      + recencyScore * LEARNER_STATE_POLICY.weights.recency,
  );
  const direction = momentumDirection(state.dailyActivityCredits);
  const previousWeekWasQuiet = state.dailyActivityCredits
    .slice(0, LEARNER_STATE_POLICY.directionWindowDays)
    .every((value) => value === 0);
  const recentLearningReturn = state.dailyActivityCredits
    .slice(-LEARNER_STATE_POLICY.recentReturnDays)
    .some((value) => value > 0);

  return {
    battery: {
      score: state.languageBattery,
      daysSinceActivity: state.daysSinceActivity,
    },
    consistency: {
      score: consistencyScore,
      activeDays: state.activeDaysLast14,
    },
    momentum: {
      score,
      level: momentumLevel(score, baseline.targetBattery),
      direction,
      returning: previousWeekWasQuiet && recentLearningReturn,
    },
    lastMeaningfulActivityAt: state.lastMeaningfulActivityAt,
  };
}

function isoWeekday(localDate: string) {
  const weekday = new Date(`${localDate}T00:00:00Z`).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function deriveScheduleFit(
  appointments: Doc<"coachAppointmentOccurrences">[],
): LearnerStateSnapshot["scheduleFit"] {
  const outcomes = appointments
    .filter((appointment) => appointment.status === "attended" || appointment.status === "missed")
    .sort((left, right) => right.startAt - left.startAt);
  const attendedAppointments = outcomes.filter((appointment) => appointment.status === "attended").length;
  const missedAppointments = outcomes.filter((appointment) => appointment.status === "missed").length;
  const consecutiveMisses = outcomes.findIndex((appointment) => appointment.status === "attended");
  const outcomesByDate = new Map<string, { attended: boolean; missed: boolean }>();
  for (const appointment of outcomes) {
    const date = outcomesByDate.get(appointment.sourceLocalDate)
      ?? { attended: false, missed: false };
    date.attended ||= appointment.status === "attended";
    date.missed ||= appointment.status === "missed";
    outcomesByDate.set(appointment.sourceLocalDate, date);
  }
  const observedDays = outcomesByDate.size;
  const missedDays = [...outcomesByDate.values()]
    .filter((outcome) => outcome.missed && !outcome.attended)
    .length;

  return {
    score: outcomes.length > 0
      ? Math.round((attendedAppointments / outcomes.length) * 100)
      : null,
    observedAppointments: outcomes.length,
    attendedAppointments,
    missedAppointments,
    consecutiveMisses: consecutiveMisses === -1 ? outcomes.length : consecutiveMisses,
    observedDays,
    missedDays,
    recentAppointmentOutcomes: outcomes.map((appointment) => ({
      startAt: appointment.startAt,
      weekday: isoWeekday(appointment.sourceLocalDate),
      startMinute: appointment.sourceStartMinute,
      status: appointment.status as "attended" | "missed",
    })),
  };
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
  const learning = deriveLearningMeasures(input.state);
  const calendarGated = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
  const scheduleFit = deriveScheduleFit(calendarGated ? input.appointments : []);
  const expectedAppointmentsPer14 = calendarGated ? (input.schedule?.weeklySlots.length ?? 0) * 2 : 0;
  const reasons = [
    `${input.state.activeDaysLast14} active days against a ${baseline.expectedActiveDaysPer14}-day baseline`,
    ...(calendarGated ? [
      scheduleFit.observedAppointments > 0
        ? `${scheduleFit.attendedAppointments} attended and ${scheduleFit.missedAppointments} missed recent appointments`
        : "no recent appointment outcomes",
    ] : []),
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
    battery: learning.battery,
    consistency: learning.consistency,
    momentum: learning.momentum,
    scheduleFit,
    lastMeaningfulActivityAt: learning.lastMeaningfulActivityAt,
    reasons,
  };
}
