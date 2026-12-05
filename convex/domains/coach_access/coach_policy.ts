import type { CoachPolicySettings } from "./model";

export const COACH_POLICY_KEY = "base";
export const COACH_POLICY_VERSION = 5;

export const SAFE_COACH_POLICY: CoachPolicySettings = {
  minRecurringDays: 2,
  maxRecurringDays: 5,
  slotMinutes: 180,
  timeIncrementMinutes: 30,
  maxSlotsPerDay: 2,
  allowAllDay: false,
  offeredStartMinutes: [8 * 60, 11 * 60, 14 * 60, 17 * 60, 20 * 60, 23 * 60],
  limitedGeneralTurnsPerLocalDay: 30,
  limitedSessionsPerLocalDay: 1,
  limitedGeneralTurnsPerSession: 30,
  maxGeneralTurnsPerSession: 30,
  structuredFlowGraceMinutes: 30,
  recurringEditsPerRollingWeek: 3,
  reschedulesPerRollingWeek: 3,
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
    scene_description: 30,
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
  maxGraceMinutes: 120,
  maxMaterializationDays: 90,
  maxReminderOffsetMinutes: 1440,
  maxSlotsPerDay: 6,
} as const;
