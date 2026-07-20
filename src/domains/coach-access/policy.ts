import type { CoachPolicySettings, CoachScheduleAllowance, CoachScheduleDraft, CoachScheduleSlot } from "@/domains/coach-access/model";
import type { TrainingRhythm } from "@/domains/learning-profile/model";

export const COACH_POLICY_KEY = "base";
export const COACH_POLICY_VERSION = 3;

export const SAFE_COACH_POLICY: CoachPolicySettings = {
  minRecurringDays: 2,
  maxRecurringDays: 5,
  slotMinutes: 180,
  timeIncrementMinutes: 30,
  maxSlotsPerDay: 2,
  allowAllDay: false,
  offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60],
  limitedGeneralTurnsPerLocalDay: 30,
  limitedSessionsPerLocalDay: 1,
  limitedGeneralTurnsPerSession: 30,
  freeConversationMinutes: 20,
  maxGeneralTurnsPerSession: 30,
  structuredFlowGraceMinutes: 30,
  recurringEditsPerRollingWeek: 2,
  reschedulesPerRollingWeek: 2,
  rescheduleHorizonDays: 7,
  materializationHorizonDays: 42,
  reminderOffsetsMinutes: [15, 30, 60],
  appointmentMissionCounts: { pulse: 1, flow: 1, immersion: 2 },
  enabledStructuredFlows: ["reading_lab", "roleplay", "guided_learning"],
  operationalAiLimits: {
    coach_chat: 200,
    reading_generation: 30,
    roleplay_scenario: 30,
    roleplay_suggestion: 60,
    roleplay_turn: 150,
    roleplay_coach: 150,
    roleplay_review: 30,
    guided_learning: 80,
  },
  relationshipThresholds: {
    lateChangeMinutes: 120,
    gentleMisses: 1,
    gentleLateChanges: 2,
    mismatchMisses: 2,
    mismatchRecentAppointments: 4,
    mismatchLateChanges: 3,
    directMisses: 3,
    directRecentAppointments: 5,
    directLateChanges: 5,
  },
  notificationsEnabled: true,
};

export const COACH_POLICY_HARD_LIMITS = {
  maxRecurringDays: 6,
  maxSlotMinutes: 240,
  maxLimitedTurns: 30,
  maxLimitedSessions: 10,
  maxFreeConversationMinutes: 120,
  maxGraceMinutes: 120,
  maxMaterializationDays: 90,
  maxReminderOffsetMinutes: 1440,
  maxSlotsPerDay: 5,
} as const;

export function defaultCoachSlots(rhythm: TrainingRhythm): CoachScheduleSlot[] {
  const weekdays = rhythm === "pulse" ? [2, 4] : rhythm === "immersion" ? [1, 2, 3, 4, 5] : [1, 3, 5];
  return weekdays.map((weekday) => ({ weekday, startMinute: 17 * 60 }));
}

export function defaultCoachSchedule(
  rhythm: TrainingRhythm,
  notificationsEnabled = true,
): CoachScheduleDraft {
  return {
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    weeklySlots: defaultCoachSlots(rhythm),
    notificationsEnabled,
    reminderOffsetMinutes: 30,
  };
}

export function defaultCoachScheduleForAllowance(
  rhythm: TrainingRhythm,
  allowance: CoachScheduleAllowance,
  notificationsEnabled = true,
): CoachScheduleDraft {
  const suggestedStart = allowance.offeredStartMinutes[3] ?? allowance.offeredStartMinutes[0] ?? 17 * 60;
  const reminderOffsetMinutes = allowance.reminderOffsetsMinutes.includes(30)
    ? 30
    : allowance.reminderOffsetsMinutes[0];
  return {
    ...defaultCoachSchedule(rhythm, notificationsEnabled),
    weeklySlots: defaultCoachSlots(rhythm).map((slot) => ({ ...slot, startMinute: suggestedStart })),
    reminderOffsetMinutes,
  };
}

export function coachScheduleDraftMatchesAllowance(
  draft: CoachScheduleDraft,
  allowance: CoachScheduleAllowance,
) {
  const slotsByDay = new Map<number, CoachScheduleSlot[]>();
  for (const slot of draft.weeklySlots) {
    const slots = slotsByDay.get(slot.weekday) ?? [];
    slots.push(slot);
    slotsByDay.set(slot.weekday, slots);
  }
  return slotsByDay.size >= allowance.minDays
    && slotsByDay.size <= allowance.maxDays
    && [...slotsByDay.values()].every((slots) => slots.length <= allowance.maxSlotsPerDay)
    && allowance.reminderOffsetsMinutes.includes(draft.reminderOffsetMinutes);
}
