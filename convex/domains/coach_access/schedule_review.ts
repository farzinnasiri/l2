import type { Doc } from "../../_generated/dataModel";
import type { LearnerStateSnapshot } from "../learner_state/model";
import { isoWeekday } from "../../platform/time/local_calendar";

export type ScheduleReviewKind =
  | "repeated_reschedule"
  | "time_band_mismatch"
  | "slot_mismatch"
  | "late_arrival"
  | "appointment_load_mismatch";

export type ScheduleReviewSlot = {
  weekday: number;
  startMinute: number;
};

export type ScheduleReviewRecommendation = {
  key: string;
  kind: ScheduleReviewKind;
  affectedSlots: ScheduleReviewSlot[];
  suggestedSlots: ScheduleReviewSlot[];
  currentSlots: ScheduleReviewSlot[];
  proposedSlots: ScheduleReviewSlot[];
  evidence: {
    attended: number;
    missed: number;
    observed: number;
    repeatedChanges: number;
    averageLateMinutes: number;
  };
};

export const SCHEDULE_REVIEW_POLICY = {
  version: 4,
  observationDays: 42,
  minimumOutcomes: 4,
  minimumSlotOutcomes: 2,
  minimumSlotMisses: 2,
  slotMissRate: 0.67,
  loadDayMissRate: 0.5,
  minimumLoadObservedDays: 4,
  minimumLoadMissedDays: 3,
  minimumFailedWeekdayCoverage: 0.5,
  maximumLoadReductionShare: 0.5,
  severeLoadMissRate: 0.85,
  severeFailedWeekdayCoverage: 0.8,
  repeatedReschedules: 2,
  lateArrivalMinutes: 30,
  repeatedLateArrivals: 2,
  maximumOutcomes: 180,
} as const;

type ScheduleReviewInput = {
  schedule: Pick<Doc<"coachSchedules">, "_id" | "revision" | "weeklySlots">;
  appointments: Doc<"coachAppointmentOccurrences">[];
  exceptions: Doc<"coachScheduleExceptions">[];
  scheduleFit: LearnerStateSnapshot["scheduleFit"];
  allowance: {
    minDays: number;
    offeredStartMinutes: number[];
  };
};

type SlotStats = ScheduleReviewSlot & {
  attended: number;
  missed: number;
  lateMinutes: number[];
};

type WeekdayLoadStats = {
  weekday: number;
  attendedDays: number;
  missedDays: number;
};

function slotKey(slot: ScheduleReviewSlot) {
  return `${slot.weekday}:${slot.startMinute}`;
}

function uniqueSlots(slots: ScheduleReviewSlot[]) {
  const seen = new Set<string>();
  return slots
    .filter((slot) => {
      const key = slotKey(slot);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((left, right) => left.weekday - right.weekday || left.startMinute - right.startMinute);
}

function replaceSlots(
  current: ScheduleReviewSlot[],
  affected: ScheduleReviewSlot[],
  suggested: ScheduleReviewSlot[],
) {
  const removed = new Set(affected.map(slotKey));
  return uniqueSlots([
    ...current.filter((slot) => !removed.has(slotKey(slot))),
    ...suggested,
  ]);
}

function hash(value: string) {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
}

function recommendation(input: Omit<ScheduleReviewRecommendation, "key"> & {
  scheduleRevision: number;
}) {
  const { scheduleRevision, ...result } = input;
  const fingerprint = hash(JSON.stringify({
    scheduleRevision,
    kind: result.kind,
    affectedSlots: result.affectedSlots,
    suggestedSlots: result.suggestedSlots,
    evidence: result.evidence,
  }));
  return { key: `${scheduleRevision}:${fingerprint}`, ...result };
}

export function scheduleReviewKeyMatchesRevision(
  key: string,
  scheduleRevision: number,
) {
  return key.startsWith(`${scheduleRevision}:`)
    && /^[0-9]+:[a-z0-9]+$/.test(key);
}

function nextStartMinute(current: number, offered: number[]) {
  const sorted = [...offered].sort((left, right) => left - right);
  return sorted.find((minute) => minute > current)
    ?? sorted.find((minute) => minute !== current)
    ?? null;
}

function replacementSlotsForMismatches(
  mismatched: ScheduleReviewSlot[],
  current: ScheduleReviewSlot[],
  preferredStart: number | undefined,
  offeredStarts: number[],
) {
  const affected = new Set(mismatched.map(slotKey));
  const occupiedByDay = new Map<number, Set<number>>();
  const failedStartsByDay = new Map<number, Set<number>>();

  for (const slot of current) {
    if (affected.has(slotKey(slot))) continue;
    const occupied = occupiedByDay.get(slot.weekday) ?? new Set<number>();
    occupied.add(slot.startMinute);
    occupiedByDay.set(slot.weekday, occupied);
  }
  for (const slot of mismatched) {
    const failed = failedStartsByDay.get(slot.weekday) ?? new Set<number>();
    failed.add(slot.startMinute);
    failedStartsByDay.set(slot.weekday, failed);
  }

  const replacements: ScheduleReviewSlot[] = [];
  for (const slot of mismatched) {
    const candidates = [
      ...(preferredStart === undefined ? [] : [preferredStart]),
      ...offeredStarts.filter((minute) => minute > slot.startMinute),
      ...offeredStarts,
    ].filter((minute, index, values) => values.indexOf(minute) === index);
    const occupied = occupiedByDay.get(slot.weekday) ?? new Set<number>();
    const failed = failedStartsByDay.get(slot.weekday) ?? new Set<number>();
    const target = candidates.find(
      (minute) => !failed.has(minute) && !occupied.has(minute),
    ) ?? candidates.find((minute) => !failed.has(minute));
    if (target === undefined) return null;

    replacements.push({ weekday: slot.weekday, startMinute: target });
    occupied.add(target);
    occupiedByDay.set(slot.weekday, occupied);
  }
  return replacements;
}

function distinctDays(slots: ScheduleReviewSlot[]) {
  return new Set(slots.map((slot) => slot.weekday)).size;
}

function loadAdjustment(input: {
  appointments: Doc<"coachAppointmentOccurrences">[];
  currentSlots: ScheduleReviewSlot[];
  minDays: number;
}) {
  const outcomesByDate = new Map<string, {
    weekday: number;
    attended: boolean;
    missed: boolean;
  }>();
  let attendedAppointments = 0;
  let missedAppointments = 0;

  for (const appointment of input.appointments) {
    if (
      appointment.source !== "recurring"
      || (appointment.status !== "attended" && appointment.status !== "missed")
    ) continue;
    const outcome = outcomesByDate.get(appointment.sourceLocalDate) ?? {
      weekday: isoWeekday(appointment.sourceLocalDate),
      attended: false,
      missed: false,
    };
    if (appointment.status === "attended") {
      outcome.attended = true;
      attendedAppointments += 1;
    } else {
      outcome.missed = true;
      missedAppointments += 1;
    }
    outcomesByDate.set(appointment.sourceLocalDate, outcome);
  }

  const weekdays = [...new Set(input.currentSlots.map((slot) => slot.weekday))];
  const weekdayStats = new Map(
    weekdays.map((weekday) => [
      weekday,
      { weekday, attendedDays: 0, missedDays: 0 } satisfies WeekdayLoadStats,
    ]),
  );
  let attendedDays = 0;
  let missedDays = 0;
  for (const outcome of outcomesByDate.values()) {
    const stats = weekdayStats.get(outcome.weekday);
    if (!stats) continue;
    if (outcome.attended) {
      attendedDays += 1;
      stats.attendedDays += 1;
    } else if (outcome.missed) {
      missedDays += 1;
      stats.missedDays += 1;
    }
  }

  const observedDays = attendedDays + missedDays;
  const failedWeekdays = [...weekdayStats.values()]
    .filter((stats) => stats.missedDays > 0)
    .length;
  const requiredFailedWeekdays = Math.min(
    weekdays.length,
    Math.max(
      2,
      Math.ceil(weekdays.length * SCHEDULE_REVIEW_POLICY.minimumFailedWeekdayCoverage),
    ),
  );
  const dayMissRate = observedDays > 0 ? missedDays / observedDays : 0;
  const canReduceDays = weekdays.length > input.minDays;
  const broadMismatch =
    canReduceDays
    && observedDays >= SCHEDULE_REVIEW_POLICY.minimumLoadObservedDays
    && missedDays >= SCHEDULE_REVIEW_POLICY.minimumLoadMissedDays
    && dayMissRate >= SCHEDULE_REVIEW_POLICY.loadDayMissRate
    && failedWeekdays >= requiredFailedWeekdays;
  if (!broadMismatch) return null;

  // Partial failure earns a staged reduction. Near-total failure across the
  // week is different evidence: reset to the smallest viable rhythm.
  const possibleReduction = weekdays.length - input.minDays;
  const observationCoverage = Math.min(1, observedDays / weekdays.length);
  const failedWeekdayCoverage = failedWeekdays / weekdays.length;
  const severeBroadMismatch =
    dayMissRate >= SCHEDULE_REVIEW_POLICY.severeLoadMissRate
    && failedWeekdayCoverage >= SCHEDULE_REVIEW_POLICY.severeFailedWeekdayCoverage
    && observationCoverage >= 1;
  const evidenceStrength = Math.min(
    observationCoverage,
    failedWeekdayCoverage,
  );
  const evidenceBackedReduction = Math.max(
    1,
    Math.floor(possibleReduction * dayMissRate * evidenceStrength),
  );
  const largestSafeStep = Math.max(
    1,
    Math.ceil(
      possibleReduction * SCHEDULE_REVIEW_POLICY.maximumLoadReductionShare,
    ),
  );
  const reduction = severeBroadMismatch
    ? possibleReduction
    : Math.min(evidenceBackedReduction, largestSafeStep);
  const targetDays = weekdays.length - reduction;

  const rankedWeekdays = [...weekdayStats.values()].sort((left, right) => {
    const leftObserved = left.attendedDays + left.missedDays;
    const rightObserved = right.attendedDays + right.missedDays;
    const leftReliability = (left.attendedDays + 1) / (leftObserved + 2);
    const rightReliability = (right.attendedDays + 1) / (rightObserved + 2);
    return rightReliability - leftReliability
      || right.attendedDays - left.attendedDays
      || left.missedDays - right.missedDays
      || left.weekday - right.weekday;
  });
  const retainedWeekdays = new Set(
    rankedWeekdays.slice(0, targetDays).map((stats) => stats.weekday),
  );
  const retainedSlots = input.currentSlots.filter(
    (slot) => retainedWeekdays.has(slot.weekday),
  );
  const proposedSlots = severeBroadMismatch
    ? [...retainedWeekdays].flatMap((weekday) =>
        retainedSlots.find((slot) => slot.weekday === weekday) ?? []
      )
    : retainedSlots;
  const proposedKeys = new Set(proposedSlots.map(slotKey));
  const affectedSlots = input.currentSlots.filter(
    (slot) => !proposedKeys.has(slotKey(slot)),
  );

  return {
    affectedSlots,
    proposedSlots,
    evidence: {
      attended: attendedAppointments,
      missed: missedAppointments,
      observed: attendedAppointments + missedAppointments,
      repeatedChanges: 0,
      averageLateMinutes: 0,
    },
  };
}

export function recommendScheduleAdjustment(
  input: ScheduleReviewInput,
): ScheduleReviewRecommendation | null {
  const currentSlots = uniqueSlots(input.schedule.weeklySlots);
  if (currentSlots.length === 0) return null;
  const currentKeys = new Set(currentSlots.map(slotKey));
  const currentAppointments = input.appointments.filter((appointment) =>
    currentKeys.has(slotKey({
      weekday: isoWeekday(appointment.sourceLocalDate),
      startMinute: appointment.sourceStartMinute,
    })),
  );

  const rescheduledByException = new Map(
    currentAppointments
      .filter((appointment) => appointment.source === "rescheduled" && appointment.exceptionId)
      .map((appointment) => [String(appointment.exceptionId), appointment]),
  );
  const rescheduleGroups = new Map<string, {
    source: ScheduleReviewSlot;
    target: ScheduleReviewSlot;
    count: number;
    attended: number;
  }>();
  for (const exception of input.exceptions) {
    if (
      exception.scheduleRevision !== input.schedule.revision
      || exception.kind !== "reschedule"
      || exception.status === "reverted"
      || exception.targetLocalDate === undefined
      || exception.targetStartMinute === undefined
    ) continue;
    const source = {
      weekday: isoWeekday(exception.sourceLocalDate),
      startMinute: exception.sourceStartMinute,
    };
    if (!currentKeys.has(slotKey(source))) continue;
    const target = {
      weekday: isoWeekday(exception.targetLocalDate),
      startMinute: exception.targetStartMinute,
    };
    const key = `${slotKey(source)}>${slotKey(target)}`;
    const group = rescheduleGroups.get(key) ?? { source, target, count: 0, attended: 0 };
    group.count += 1;
    if (rescheduledByException.get(String(exception._id))?.status === "attended") {
      group.attended += 1;
    }
    rescheduleGroups.set(key, group);
  }
  const repeatedMove = [...rescheduleGroups.values()]
    .filter((group) => group.count >= SCHEDULE_REVIEW_POLICY.repeatedReschedules)
    .sort((left, right) => right.attended - left.attended || right.count - left.count)[0];
  if (repeatedMove) {
    const proposedSlots = replaceSlots(currentSlots, [repeatedMove.source], [repeatedMove.target]);
    if (distinctDays(proposedSlots) >= input.allowance.minDays) {
      return recommendation({
        scheduleRevision: input.schedule.revision,
        kind: "repeated_reschedule",
        affectedSlots: [repeatedMove.source],
        suggestedSlots: [repeatedMove.target],
        currentSlots,
        proposedSlots,
        evidence: {
          attended: repeatedMove.attended,
          missed: 0,
          observed: repeatedMove.count,
          repeatedChanges: repeatedMove.count,
          averageLateMinutes: 0,
        },
      });
    }
  }

  const stats = new Map<string, SlotStats>();
  for (const slot of currentSlots) {
    stats.set(slotKey(slot), { ...slot, attended: 0, missed: 0, lateMinutes: [] });
  }
  for (const appointment of currentAppointments) {
    if (
      appointment.source !== "recurring"
      || (appointment.status !== "attended" && appointment.status !== "missed")
    ) continue;
    const key = slotKey({
      weekday: isoWeekday(appointment.sourceLocalDate),
      startMinute: appointment.sourceStartMinute,
    });
    const item = stats.get(key);
    if (!item) continue;
    if (appointment.status === "attended") {
      item.attended += 1;
      if (appointment.arrivedAt && appointment.arrivedAt > appointment.startAt) {
        item.lateMinutes.push(Math.round((appointment.arrivedAt - appointment.startAt) / 60_000));
      }
    } else {
      item.missed += 1;
    }
  }
  const observed = [...stats.values()];
  const totals = observed.reduce(
    (sum, item) => ({
      attended: sum.attended + item.attended,
      missed: sum.missed + item.missed,
    }),
    { attended: 0, missed: 0 },
  );

  const totalOutcomes = totals.attended + totals.missed;
  const load = totalOutcomes >= SCHEDULE_REVIEW_POLICY.minimumOutcomes
    ? loadAdjustment({
        appointments: currentAppointments,
        currentSlots,
        minDays: input.allowance.minDays,
      })
    : null;
  if (load) {
    return recommendation({
      scheduleRevision: input.schedule.revision,
      kind: "appointment_load_mismatch",
      affectedSlots: load.affectedSlots,
      suggestedSlots: [],
      currentSlots,
      proposedSlots: load.proposedSlots,
      evidence: load.evidence,
    });
  }

  const mismatched = observed
    .filter((item) => {
      const count = item.attended + item.missed;
      return count >= SCHEDULE_REVIEW_POLICY.minimumSlotOutcomes
        && item.missed >= SCHEDULE_REVIEW_POLICY.minimumSlotMisses
        && item.missed / count >= SCHEDULE_REVIEW_POLICY.slotMissRate;
    })
    .sort((left, right) => {
      const leftRate = left.missed / (left.attended + left.missed);
      const rightRate = right.missed / (right.attended + right.missed);
      return rightRate - leftRate || right.missed - left.missed;
    });

  if (mismatched.length > 0) {
    const sameStart = mismatched.every((item) => item.startMinute === mismatched[0].startMinute);
    const successfulStart = observed
      .filter((item) => !mismatched.some((candidate) => slotKey(candidate) === slotKey(item)))
      .filter((item) => item.attended >= 2 && item.attended > item.missed)
      .sort((left, right) => right.attended - left.attended)[0]?.startMinute;
    const suggestedSlots = replacementSlotsForMismatches(
      mismatched,
      currentSlots,
      successfulStart,
      input.allowance.offeredStartMinutes,
    );
    if (suggestedSlots) {
      const proposedSlots = replaceSlots(currentSlots, mismatched, suggestedSlots);
      return recommendation({
        scheduleRevision: input.schedule.revision,
        kind: sameStart && mismatched.length > 1 ? "time_band_mismatch" : "slot_mismatch",
        affectedSlots: mismatched,
        suggestedSlots,
        currentSlots,
        proposedSlots,
        evidence: {
          attended: mismatched.reduce((sum, item) => sum + item.attended, 0),
          missed: mismatched.reduce((sum, item) => sum + item.missed, 0),
          observed: mismatched.reduce((sum, item) => sum + item.attended + item.missed, 0),
          repeatedChanges: 0,
          averageLateMinutes: 0,
        },
      });
    }
  }

  const late = observed
    .map((item) => ({
      ...item,
      averageLateMinutes: item.lateMinutes.length
        ? Math.round(item.lateMinutes.reduce((sum, minutes) => sum + minutes, 0) / item.lateMinutes.length)
        : 0,
    }))
    .filter((item) =>
      item.lateMinutes.length >= SCHEDULE_REVIEW_POLICY.repeatedLateArrivals
      && item.averageLateMinutes >= SCHEDULE_REVIEW_POLICY.lateArrivalMinutes
    )
    .sort((left, right) => right.averageLateMinutes - left.averageLateMinutes)[0];
  if (late) {
    const targetStart = nextStartMinute(late.startMinute, input.allowance.offeredStartMinutes);
    if (targetStart !== null) {
      const affectedSlots = [{ weekday: late.weekday, startMinute: late.startMinute }];
      const suggestedSlots = [{ weekday: late.weekday, startMinute: targetStart }];
      return recommendation({
        scheduleRevision: input.schedule.revision,
        kind: "late_arrival",
        affectedSlots,
        suggestedSlots,
        currentSlots,
        proposedSlots: replaceSlots(currentSlots, affectedSlots, suggestedSlots),
        evidence: {
          attended: late.attended,
          missed: late.missed,
          observed: late.attended + late.missed,
          repeatedChanges: 0,
          averageLateMinutes: late.averageLateMinutes,
        },
      });
    }
  }

  return null;
}
