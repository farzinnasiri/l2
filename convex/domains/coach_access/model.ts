import type { Infer } from "convex/values";
import type { coachCapabilityValidator, coachPolicySettingsValidator } from "../../schemaValidators";

export type EntitlementAccessMode = "standard" | "unrestricted";
export type EntitlementSource = "default" | "subscription" | "billing" | "manual";

export type CoachCapability = Infer<typeof coachCapabilityValidator>;

export type CoachPolicySettings = Infer<typeof coachPolicySettingsValidator>;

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
