import type { LearnerStateSnapshot } from "../learner_state/model";

export type CoachEmailKind =
  | "steady"
  | "in_motion"
  | "reduced_pressure"
  | "final_notice"
  | "returning";

type DeliverySummary = {
  kind?: CoachEmailKind;
  createdAt: number;
};

export type CoachEmailDecision =
  | { send: false; reason: "quiet_after_final_notice" }
  | { send: true; kind: CoachEmailKind; reason: string };

export const COACH_EMAIL_POLICY = {
  version: 1,
  insufficientHistoryDays: 3,
  sustainedInactivityObservationDays: 10,
  sustainedInactivityDays: 10,
  repeatedMisses: 3,
} as const;

export function decideCoachEmail(input: {
  enabled: boolean;
  learnerState: LearnerStateSnapshot;
  latestDelivery: DeliverySummary | null;
  latestFinalNotice: DeliverySummary | null;
  latestReturning: DeliverySummary | null;
}): CoachEmailDecision {
  if (!input.enabled) {
    return { send: true, kind: "steady", reason: "adaptive_email_disabled" };
  }

  const latestAttendedAt = input.learnerState.scheduleFit.recentAppointmentOutcomes
    .find((outcome) => outcome.status === "attended")?.startAt ?? 0;
  const lastActivityAt = Math.max(
    input.learnerState.lastMeaningfulActivityAt ?? 0,
    latestAttendedAt,
  );
  if (input.latestFinalNotice && lastActivityAt <= input.latestFinalNotice.createdAt) {
    return { send: false, reason: "quiet_after_final_notice" };
  }
  if (input.latestFinalNotice
    && lastActivityAt > input.latestFinalNotice.createdAt
    && (!input.latestDelivery || input.latestDelivery.createdAt <= input.latestFinalNotice.createdAt)) {
    return { send: true, kind: "returning", reason: "meaningful_activity_after_final_notice" };
  }
  if (input.learnerState.baseline.observationDays < COACH_EMAIL_POLICY.insufficientHistoryDays
    && input.learnerState.scheduleFit.missedAppointments === 0) {
    return { send: true, kind: "steady", reason: "insufficient_history" };
  }

  const daysSinceActivity = input.learnerState.battery.daysSinceActivity;
  const latestRecoveryAt = input.latestReturning
    && (!input.latestFinalNotice || input.latestReturning.createdAt > input.latestFinalNotice.createdAt)
    ? input.latestReturning.createdAt
    : 0;
  const currentEpisodeOutcomes = input.learnerState.scheduleFit.recentAppointmentOutcomes
    .filter((outcome) => outcome.startAt > latestRecoveryAt);
  let consecutiveMisses = 0;
  for (const outcome of currentEpisodeOutcomes) {
    if (outcome.status === "attended") break;
    consecutiveMisses += 1;
  }
  const momentumIsDown = input.learnerState.momentum.level === "below_baseline"
    || input.learnerState.momentum.direction === "falling";
  const sustainedInactivity = input.learnerState.momentum.level === "below_baseline"
    && input.learnerState.baseline.observationDays >= COACH_EMAIL_POLICY.sustainedInactivityObservationDays
    && (daysSinceActivity === null || daysSinceActivity >= COACH_EMAIL_POLICY.sustainedInactivityDays);
  const repeatedMisses = consecutiveMisses >= COACH_EMAIL_POLICY.repeatedMisses && momentumIsDown;
  const reducedPressureAlreadyTried = input.latestDelivery?.kind === "reduced_pressure";
  if (repeatedMisses || (sustainedInactivity && reducedPressureAlreadyTried)) {
    return { send: true, kind: "final_notice", reason: "sustained_disengagement" };
  }
  if (momentumIsDown) {
    return { send: true, kind: "reduced_pressure", reason: "momentum_below_baseline" };
  }
  if (input.learnerState.momentum.level === "above_baseline"
    || input.learnerState.momentum.direction === "rising") {
    return { send: true, kind: "in_motion", reason: "momentum_above_baseline" };
  }
  return { send: true, kind: "steady", reason: "momentum_near_baseline" };
}
