import type { Id } from "../../../convex/_generated/dataModel";

export type CoachAccessState = "limited" | "available";
export type CoachAccessMode = "limited" | "available" | "unrestricted";
export type ActivityAvailability = "anytime" | "coach_window";
export type EntitlementAccessMode = "standard" | "unrestricted";
export type EntitlementSource = "default" | "subscription" | "billing" | "manual";

export type AccessPlan = {
  key: string;
  version: number;
  coachPolicyKey: string;
};

export type AccessGrant = {
  scope: "all" | "coach";
  mode: "unrestricted";
  expiresAt?: number;
};

export type CoachCapability =
  | "general_conversation"
  | "conversation_focus"
  | "reading_lab_start"
  | "reading_lab_discuss"
  | "roleplay_start"
  | "roleplay_suggestion"
  | "roleplay_turn"
  | "life_episode_turn"
  | "roleplay_coach_help"
  | "roleplay_situation_read"
  | "guided_learning_start"
  | "guided_learning_turn"
  | "scene_description_start"
  | "scene_description_turn"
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

export type CoachPolicy = {
  key: string;
  version: number;
  settings: CoachPolicySettings;
};

export type CoachEntitlement = {
  planKey: string;
  planVersion: number;
  policyKey: string;
  policyVersion: number;
  settings: CoachPolicySettings;
  source: EntitlementSource;
  accessMode: EntitlementAccessMode;
  allAccessMode: EntitlementAccessMode;
  unrestricted: boolean;
  unrestrictedAll: boolean;
  accessGrantExpiresAt?: number;
  allAccessGrantExpiresAt?: number;
  fallback: boolean;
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

export type CoachAppointment = {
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
  | "COACH_WINDOW_ENDED"
  | "COACH_LEASE_EXPIRED"
  | "COACH_SCHEDULE_CONFLICT"
  | "COACH_SCHEDULE_CHANGE_LIMIT"
  | "COACH_RESCHEDULE_LIMIT";

export type CapabilityDecision = {
  allowed: boolean;
  code?: string;
  availableAt?: number;
  appointmentId?: Id<"coachAppointmentOccurrences">;
  leaseExpiresAt?: number;
};

/**
 * Capability maps cross a frontend/backend rollout boundary. A newly deployed
 * frontend must treat an absent capability as unavailable until the backend
 * that owns the decision is present.
 */
export function capabilityDecisionAllowed(
  capabilities: Partial<Record<CoachCapability, CapabilityDecision>> | undefined,
  capability: CoachCapability,
) {
  return capabilities?.[capability]?.allowed ?? false;
}

export type AvailabilityWindow = {
  startAt: number;
  endAt: number;
};

export type UsageBudget = {
  limit: number;
  used: number;
  reserved: number;
  remaining: number;
  sessionLimit: number;
  sessionsUsed: number;
  sessionsRemaining: number;
  resetsAt: number;
};

export type AccessClaim = {
  id: Id<"coachAccessClaims">;
  capability: CoachCapability;
  accessMode: CoachAccessMode;
  appointmentId?: Id<"coachAppointmentOccurrences">;
  leaseExpiresAt?: number;
};

export type CoachAccessView = {
  state: CoachAccessState;
  accessMode: CoachAccessMode;
  scheduleRequired: boolean;
  timeZone: string;
  presentationNow: number;
  nextTransitionAt: number | null;
  activeAppointment: CoachAppointment | null;
  nextAppointment: CoachAppointment | null;
  nextAvailabilityWindow: AvailabilityWindow | null;
  limitedChat: UsageBudget;
  capabilities: Record<CoachCapability, CapabilityDecision>;
  policy: CoachPolicySettings;
};
