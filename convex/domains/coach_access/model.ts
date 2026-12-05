import type { Infer } from "convex/values";
import type { Id } from "../../_generated/dataModel";
import type { coachCapabilityValidator, coachPolicySettingsValidator } from "../../schemaValidators";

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

export type CoachCapability = Infer<typeof coachCapabilityValidator>;

export type CoachPolicySettings = Infer<typeof coachPolicySettingsValidator>;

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
