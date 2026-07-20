/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accessPlans from "../accessPlans.js";
import type * as adminAccess from "../adminAccess.js";
import type * as ai from "../ai.js";
import type * as aiUsage from "../aiUsage.js";
import type * as chat from "../chat.js";
import type * as chatActions from "../chatActions.js";
import type * as coachAccess from "../coachAccess.js";
import type * as coachAppointmentScheduler from "../coachAppointmentScheduler.js";
import type * as coachAvailability from "../coachAvailability.js";
import type * as coachBriefs from "../coachBriefs.js";
import type * as coachPolicies from "../coachPolicies.js";
import type * as coachReminders from "../coachReminders.js";
import type * as commitmentNarration from "../commitmentNarration.js";
import type * as commitmentNarrationActions from "../commitmentNarrationActions.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as digest from "../digest.js";
import type * as digestActions from "../digestActions.js";
import type * as digestScheduler from "../digestScheduler.js";
import type * as domains_learning_plan_activity_catalog from "../domains/learning_plan/activity_catalog.js";
import type * as domains_learning_plan_battery from "../domains/learning_plan/battery.js";
import type * as domains_learning_plan_evidence from "../domains/learning_plan/evidence.js";
import type * as domains_learning_plan_learning_focus from "../domains/learning_plan/learning_focus.js";
import type * as domains_learning_plan_level_readiness from "../domains/learning_plan/level_readiness.js";
import type * as domains_learning_plan_overview from "../domains/learning_plan/overview.js";
import type * as domains_learning_plan_planner from "../domains/learning_plan/planner.js";
import type * as domains_learning_plan_policy from "../domains/learning_plan/policy.js";
import type * as domains_learning_plan_state from "../domains/learning_plan/state.js";
import type * as domains_learning_plan_time from "../domains/learning_plan/time.js";
import type * as domains_learning_profile_interests from "../domains/learning_profile/interests.js";
import type * as domains_learning_profile_ownership from "../domains/learning_profile/ownership.js";
import type * as domains_practice_selection from "../domains/practice/selection.js";
import type * as domains_reading_lab_session from "../domains/reading/lab_session.js";
import type * as domains_reading_progress from "../domains/reading/progress.js";
import type * as domains_reading_repository from "../domains/reading/repository.js";
import type * as domains_vocabulary_policy from "../domains/vocabulary/policy.js";
import type * as emailTemplates_coachAppointmentReminder from "../emailTemplates/coachAppointmentReminder.js";
import type * as guidedLearning from "../guidedLearning.js";
import type * as guidedLearningActions from "../guidedLearningActions.js";
import type * as http from "../http.js";
import type * as learningActions from "../learningActions.js";
import type * as learningProfiles from "../learningProfiles.js";
import type * as lib_aiAccess from "../lib/aiAccess.js";
import type * as lib_aiTelemetry from "../lib/aiTelemetry.js";
import type * as lib_coachAvailability_access from "../lib/coachAvailability/access.js";
import type * as lib_coachAvailability_capabilities from "../lib/coachAvailability/capabilities.js";
import type * as lib_coachAvailability_claims from "../lib/coachAvailability/claims.js";
import type * as lib_coachAvailability_occurrences from "../lib/coachAvailability/occurrences.js";
import type * as lib_coachAvailability_policy from "../lib/coachAvailability/policy.js";
import type * as lib_coachAvailability_schedule from "../lib/coachAvailability/schedule.js";
import type * as lib_coachAvailability_setup from "../lib/coachAvailability/setup.js";
import type * as lib_coachAvailability_time from "../lib/coachAvailability/time.js";
import type * as lib_observability from "../lib/observability.js";
import type * as mastery from "../mastery.js";
import type * as migrations from "../migrations.js";
import type * as observability from "../observability.js";
import type * as platform_ai_reading_generation from "../platform/ai/reading_generation.js";
import type * as platform_ai_reading_import from "../platform/ai/reading_import.js";
import type * as platform_ai_reading_lab from "../platform/ai/reading_lab.js";
import type * as practice from "../practice.js";
import type * as practiceActions from "../practiceActions.js";
import type * as pushNotifications from "../pushNotifications.js";
import type * as pushSubscriptions from "../pushSubscriptions.js";
import type * as readingImportActions from "../readingImportActions.js";
import type * as readingImportHttp from "../readingImportHttp.js";
import type * as readingImports from "../readingImports.js";
import type * as readingLab from "../readingLab.js";
import type * as readingLabActions from "../readingLabActions.js";
import type * as readingLabSeeds from "../readingLabSeeds.js";
import type * as roleplay from "../roleplay.js";
import type * as roleplayActions from "../roleplayActions.js";
import type * as settings from "../settings.js";
import type * as terms from "../terms.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accessPlans: typeof accessPlans;
  adminAccess: typeof adminAccess;
  ai: typeof ai;
  aiUsage: typeof aiUsage;
  chat: typeof chat;
  chatActions: typeof chatActions;
  coachAccess: typeof coachAccess;
  coachAppointmentScheduler: typeof coachAppointmentScheduler;
  coachAvailability: typeof coachAvailability;
  coachBriefs: typeof coachBriefs;
  coachPolicies: typeof coachPolicies;
  coachReminders: typeof coachReminders;
  commitmentNarration: typeof commitmentNarration;
  commitmentNarrationActions: typeof commitmentNarrationActions;
  crons: typeof crons;
  dashboard: typeof dashboard;
  digest: typeof digest;
  digestActions: typeof digestActions;
  digestScheduler: typeof digestScheduler;
  "domains/learning_plan/activity_catalog": typeof domains_learning_plan_activity_catalog;
  "domains/learning_plan/battery": typeof domains_learning_plan_battery;
  "domains/learning_plan/evidence": typeof domains_learning_plan_evidence;
  "domains/learning_plan/learning_focus": typeof domains_learning_plan_learning_focus;
  "domains/learning_plan/level_readiness": typeof domains_learning_plan_level_readiness;
  "domains/learning_plan/overview": typeof domains_learning_plan_overview;
  "domains/learning_plan/planner": typeof domains_learning_plan_planner;
  "domains/learning_plan/policy": typeof domains_learning_plan_policy;
  "domains/learning_plan/state": typeof domains_learning_plan_state;
  "domains/learning_plan/time": typeof domains_learning_plan_time;
  "domains/learning_profile/interests": typeof domains_learning_profile_interests;
  "domains/learning_profile/ownership": typeof domains_learning_profile_ownership;
  "domains/practice/selection": typeof domains_practice_selection;
  "domains/reading/lab_session": typeof domains_reading_lab_session;
  "domains/reading/progress": typeof domains_reading_progress;
  "domains/reading/repository": typeof domains_reading_repository;
  "domains/vocabulary/policy": typeof domains_vocabulary_policy;
  "emailTemplates/coachAppointmentReminder": typeof emailTemplates_coachAppointmentReminder;
  guidedLearning: typeof guidedLearning;
  guidedLearningActions: typeof guidedLearningActions;
  http: typeof http;
  learningActions: typeof learningActions;
  learningProfiles: typeof learningProfiles;
  "lib/aiAccess": typeof lib_aiAccess;
  "lib/aiTelemetry": typeof lib_aiTelemetry;
  "lib/coachAvailability/access": typeof lib_coachAvailability_access;
  "lib/coachAvailability/capabilities": typeof lib_coachAvailability_capabilities;
  "lib/coachAvailability/claims": typeof lib_coachAvailability_claims;
  "lib/coachAvailability/occurrences": typeof lib_coachAvailability_occurrences;
  "lib/coachAvailability/policy": typeof lib_coachAvailability_policy;
  "lib/coachAvailability/schedule": typeof lib_coachAvailability_schedule;
  "lib/coachAvailability/setup": typeof lib_coachAvailability_setup;
  "lib/coachAvailability/time": typeof lib_coachAvailability_time;
  "lib/observability": typeof lib_observability;
  mastery: typeof mastery;
  migrations: typeof migrations;
  observability: typeof observability;
  "platform/ai/reading_generation": typeof platform_ai_reading_generation;
  "platform/ai/reading_import": typeof platform_ai_reading_import;
  "platform/ai/reading_lab": typeof platform_ai_reading_lab;
  practice: typeof practice;
  practiceActions: typeof practiceActions;
  pushNotifications: typeof pushNotifications;
  pushSubscriptions: typeof pushSubscriptions;
  readingImportActions: typeof readingImportActions;
  readingImportHttp: typeof readingImportHttp;
  readingImports: typeof readingImports;
  readingLab: typeof readingLab;
  readingLabActions: typeof readingLabActions;
  readingLabSeeds: typeof readingLabSeeds;
  roleplay: typeof roleplay;
  roleplayActions: typeof roleplayActions;
  settings: typeof settings;
  terms: typeof terms;
  users: typeof users;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
