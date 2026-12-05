import type { Infer } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { coachPolicySettingsValidator, storedCoachPolicySettingsValidator } from "../../schemaValidators";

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

export type CoachPolicySettings = Infer<typeof coachPolicySettingsValidator>;
export type StoredCoachPolicySettings = Infer<typeof storedCoachPolicySettingsValidator>;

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
