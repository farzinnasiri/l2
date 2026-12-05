import type { Id } from "../../_generated/dataModel";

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
