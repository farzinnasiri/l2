import type { Id } from "../../convex/_generated/dataModel";

export type CoachAvailabilityState = "limited" | "available";
export type CoachAccessMode = "limited" | "available" | "unrestricted";
export type MissionAvailability = "anytime" | "coach_window";

export type CoachCapability =
  | "general_chat"
  | "conversation_focus"
  | "reading_lab_start"
  | "reading_lab_discuss"
  | "roleplay_start"
  | "roleplay_suggestion"
  | "roleplay_turn"
  | "roleplay_coach_help"
  | "guided_learning_start"
  | "guided_learning_turn"
  | "structured_resume"
  | "structured_finalize";

export type CoachPolicySettings = {
  minRecurringDays: number;
  maxRecurringDays: number;
  slotMinutes: number;
  timeIncrementMinutes: number;
  maxSlotsPerDay?: number;
  allowAllDay?: boolean;
  offeredStartMinutes?: number[];
  limitedGeneralTurnsPerLocalDay: number;
  limitedSessionsPerLocalDay: number;
  limitedGeneralTurnsPerSession: number;
  freeConversationMinutes: number;
  maxGeneralTurnsPerSession: number;
  structuredFlowGraceMinutes: number;
  recurringEditsPerRollingWeek: number;
  reschedulesPerRollingWeek: number;
  rescheduleHorizonDays: number;
  materializationHorizonDays: number;
  reminderOffsetsMinutes: number[];
  appointmentMissionCounts: {
    pulse: number;
    flow: number;
    immersion: number;
  };
  enabledStructuredFlows: Array<"reading_lab" | "roleplay" | "guided_learning">;
  operationalAiLimits: Record<string, number>;
  relationshipThresholds: {
    lateChangeMinutes: number;
    gentleMisses: number;
    gentleLateChanges: number;
    mismatchMisses: number;
    mismatchRecentAppointments: number;
    mismatchLateChanges: number;
    directMisses: number;
    directRecentAppointments: number;
    directLateChanges: number;
  };
  notificationsEnabled: boolean;
};

export type CoachScheduleSlot = {
  weekday: number;
  startMinute: number;
};

export type CoachScheduleDraft = {
  timeZone: string;
  weeklySlots: CoachScheduleSlot[];
  notificationsEnabled: boolean;
  reminderOffsetMinutes: number;
};

export type CoachScheduleAllowance = {
  minDays: number;
  maxDays: number;
  slotDurationMinutes: number;
  maxSlotsPerDay: number;
  allowAllDay: boolean;
  customTimeIncrementMinutes: number;
  offeredStartMinutes: number[];
  reminderOffsetsMinutes: number[];
};

export type CoachOccurrenceView = {
  id: Id<"coachAppointmentOccurrences">;
  localDate: string;
  timeZone: string;
  startAt: number;
  endAt: number;
  status: "scheduled" | "attended" | "missed" | "cancelled" | "superseded";
  source: "recurring" | "rescheduled";
};

export type CoachAccessErrorCode =
  | "COACH_POLICY_UNAVAILABLE"
  | "COACH_SCHEDULE_REQUIRED"
  | "COACH_CAPABILITY_UNAVAILABLE"
  | "COACH_DAILY_BUDGET_EXHAUSTED"
  | "COACH_FREE_CONVERSATION_ENDED"
  | "COACH_WINDOW_ENDED"
  | "COACH_LEASE_EXPIRED"
  | "COACH_SCHEDULE_CONFLICT"
  | "COACH_SCHEDULE_CHANGE_LIMIT"
  | "COACH_RESCHEDULE_LIMIT";

export type CoachCapabilityDecision = {
  allowed: boolean;
  code?: string;
  availableAt?: number;
  occurrenceId?: Id<"coachAppointmentOccurrences">;
  leaseExpiresAt?: number;
};

export type CoachAvailabilityView = {
  state: CoachAvailabilityState;
  accessMode: CoachAccessMode;
  scheduleRequired: boolean;
  timeZone: string;
  presentationNow: number;
  nextTransitionAt: number | null;
  activeOccurrence: CoachOccurrenceView | null;
  nextOccurrence: CoachOccurrenceView | null;
  nextAvailabilityWindow: { startAt: number; endAt: number } | null;
  limitedChat: {
    limit: number;
    used: number;
    reserved: number;
    remaining: number;
    sessionLimit: number;
    sessionsUsed: number;
    sessionsRemaining: number;
    resetsAt: number;
  };
  freeConversation: {
    startedAt: number | null;
    endsAt: number | null;
  };
  capabilities: Record<CoachCapability, CoachCapabilityDecision>;
  policy: CoachPolicySettings;
};
