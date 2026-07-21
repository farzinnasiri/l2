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
import type * as coachAccess from "../coachAccess.js";
import type * as coachActions from "../coachActions.js";
import type * as coachAppointmentScheduler from "../coachAppointmentScheduler.js";
import type * as coachAvailability from "../coachAvailability.js";
import type * as coachBriefs from "../coachBriefs.js";
import type * as coachPolicies from "../coachPolicies.js";
import type * as coachReminders from "../coachReminders.js";
import type * as coachSessions from "../coachSessions.js";
import type * as commitmentNarration from "../commitmentNarration.js";
import type * as commitmentNarrationActions from "../commitmentNarrationActions.js";
import type * as crons from "../crons.js";
import type * as dashboard from "../dashboard.js";
import type * as domains_coach_access_access from "../domains/coach_access/access.js";
import type * as domains_coach_access_appointments from "../domains/coach_access/appointments.js";
import type * as domains_coach_access_capabilities from "../domains/coach_access/capabilities.js";
import type * as domains_coach_access_claims from "../domains/coach_access/claims.js";
import type * as domains_coach_access_policy from "../domains/coach_access/policy.js";
import type * as domains_coach_access_schedule from "../domains/coach_access/schedule.js";
import type * as domains_coach_access_setup from "../domains/coach_access/setup.js";
import type * as domains_coach_access_time from "../domains/coach_access/time.js";
import type * as domains_coaching_focus from "../domains/coaching/focus.js";
import type * as domains_coaching_reply from "../domains/coaching/reply.js";
import type * as domains_coaching_sessions from "../domains/coaching/sessions.js";
import type * as domains_coaching_turns from "../domains/coaching/turns.js";
import type * as domains_guided_learning_sessions from "../domains/guided_learning/sessions.js";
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
import type * as domains_learning_profile_projection from "../domains/learning_profile/projection.js";
import type * as domains_practice_results from "../domains/practice/results.js";
import type * as domains_practice_selection from "../domains/practice/selection.js";
import type * as domains_reading_lab_session from "../domains/reading/lab_session.js";
import type * as domains_reading_progress from "../domains/reading/progress.js";
import type * as domains_reading_repository from "../domains/reading/repository.js";
import type * as domains_roleplay_sessions from "../domains/roleplay/sessions.js";
import type * as domains_vocabulary_policy from "../domains/vocabulary/policy.js";
import type * as domains_vocabulary_review from "../domains/vocabulary/review.js";
import type * as exposure from "../exposure.js";
import type * as generalConversations from "../generalConversations.js";
import type * as guidedLearning from "../guidedLearning.js";
import type * as guidedLearningActions from "../guidedLearningActions.js";
import type * as http from "../http.js";
import type * as learningFocus from "../learningFocus.js";
import type * as learningPlan from "../learningPlan.js";
import type * as learningProfiles from "../learningProfiles.js";
import type * as migrations from "../migrations.js";
import type * as observability from "../observability.js";
import type * as platform_ai_access from "../platform/ai/access.js";
import type * as platform_ai_coach_turn from "../platform/ai/coach_turn.js";
import type * as platform_ai_general_conversation from "../platform/ai/general_conversation.js";
import type * as platform_ai_guided_learning from "../platform/ai/guided_learning.js";
import type * as platform_ai_reading_generation from "../platform/ai/reading_generation.js";
import type * as platform_ai_reading_import from "../platform/ai/reading_import.js";
import type * as platform_ai_reading_lab from "../platform/ai/reading_lab.js";
import type * as platform_ai_roleplay_coach from "../platform/ai/roleplay_coach.js";
import type * as platform_ai_roleplay_prompt from "../platform/ai/roleplay_prompt.js";
import type * as platform_ai_roleplay_review from "../platform/ai/roleplay_review.js";
import type * as platform_ai_roleplay_scenario from "../platform/ai/roleplay_scenario.js";
import type * as platform_ai_roleplay_suggestion from "../platform/ai/roleplay_suggestion.js";
import type * as platform_ai_roleplay_turn from "../platform/ai/roleplay_turn.js";
import type * as platform_notifications_coach_appointment_email from "../platform/notifications/coach_appointment_email.js";
import type * as platform_notifications_email from "../platform/notifications/email.js";
import type * as platform_notifications_push from "../platform/notifications/push.js";
import type * as platform_observability_ai_telemetry from "../platform/observability/ai_telemetry.js";
import type * as platform_observability_wide_events from "../platform/observability/wide_events.js";
import type * as platform_random_shuffle from "../platform/random/shuffle.js";
import type * as practice from "../practice.js";
import type * as practiceActions from "../practiceActions.js";
import type * as pushNotifications from "../pushNotifications.js";
import type * as pushSubscriptions from "../pushSubscriptions.js";
import type * as readingActions from "../readingActions.js";
import type * as readingImportActions from "../readingImportActions.js";
import type * as readingImportHttp from "../readingImportHttp.js";
import type * as readingImports from "../readingImports.js";
import type * as readingLab from "../readingLab.js";
import type * as readingLabActions from "../readingLabActions.js";
import type * as readingLabSeeds from "../readingLabSeeds.js";
import type * as readingScheduler from "../readingScheduler.js";
import type * as readings from "../readings.js";
import type * as roleplay from "../roleplay.js";
import type * as roleplayActions from "../roleplayActions.js";
import type * as schemaValidators from "../schemaValidators.js";
import type * as settings from "../settings.js";
import type * as terms from "../terms.js";
import type * as users from "../users.js";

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
  coachAccess: typeof coachAccess;
  coachActions: typeof coachActions;
  coachAppointmentScheduler: typeof coachAppointmentScheduler;
  coachAvailability: typeof coachAvailability;
  coachBriefs: typeof coachBriefs;
  coachPolicies: typeof coachPolicies;
  coachReminders: typeof coachReminders;
  coachSessions: typeof coachSessions;
  commitmentNarration: typeof commitmentNarration;
  commitmentNarrationActions: typeof commitmentNarrationActions;
  crons: typeof crons;
  dashboard: typeof dashboard;
  "domains/coach_access/access": typeof domains_coach_access_access;
  "domains/coach_access/appointments": typeof domains_coach_access_appointments;
  "domains/coach_access/capabilities": typeof domains_coach_access_capabilities;
  "domains/coach_access/claims": typeof domains_coach_access_claims;
  "domains/coach_access/policy": typeof domains_coach_access_policy;
  "domains/coach_access/schedule": typeof domains_coach_access_schedule;
  "domains/coach_access/setup": typeof domains_coach_access_setup;
  "domains/coach_access/time": typeof domains_coach_access_time;
  "domains/coaching/focus": typeof domains_coaching_focus;
  "domains/coaching/reply": typeof domains_coaching_reply;
  "domains/coaching/sessions": typeof domains_coaching_sessions;
  "domains/coaching/turns": typeof domains_coaching_turns;
  "domains/guided_learning/sessions": typeof domains_guided_learning_sessions;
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
  "domains/learning_profile/projection": typeof domains_learning_profile_projection;
  "domains/practice/results": typeof domains_practice_results;
  "domains/practice/selection": typeof domains_practice_selection;
  "domains/reading/lab_session": typeof domains_reading_lab_session;
  "domains/reading/progress": typeof domains_reading_progress;
  "domains/reading/repository": typeof domains_reading_repository;
  "domains/roleplay/sessions": typeof domains_roleplay_sessions;
  "domains/vocabulary/policy": typeof domains_vocabulary_policy;
  "domains/vocabulary/review": typeof domains_vocabulary_review;
  exposure: typeof exposure;
  generalConversations: typeof generalConversations;
  guidedLearning: typeof guidedLearning;
  guidedLearningActions: typeof guidedLearningActions;
  http: typeof http;
  learningFocus: typeof learningFocus;
  learningPlan: typeof learningPlan;
  learningProfiles: typeof learningProfiles;
  migrations: typeof migrations;
  observability: typeof observability;
  "platform/ai/access": typeof platform_ai_access;
  "platform/ai/coach_turn": typeof platform_ai_coach_turn;
  "platform/ai/general_conversation": typeof platform_ai_general_conversation;
  "platform/ai/guided_learning": typeof platform_ai_guided_learning;
  "platform/ai/reading_generation": typeof platform_ai_reading_generation;
  "platform/ai/reading_import": typeof platform_ai_reading_import;
  "platform/ai/reading_lab": typeof platform_ai_reading_lab;
  "platform/ai/roleplay_coach": typeof platform_ai_roleplay_coach;
  "platform/ai/roleplay_prompt": typeof platform_ai_roleplay_prompt;
  "platform/ai/roleplay_review": typeof platform_ai_roleplay_review;
  "platform/ai/roleplay_scenario": typeof platform_ai_roleplay_scenario;
  "platform/ai/roleplay_suggestion": typeof platform_ai_roleplay_suggestion;
  "platform/ai/roleplay_turn": typeof platform_ai_roleplay_turn;
  "platform/notifications/coach_appointment_email": typeof platform_notifications_coach_appointment_email;
  "platform/notifications/email": typeof platform_notifications_email;
  "platform/notifications/push": typeof platform_notifications_push;
  "platform/observability/ai_telemetry": typeof platform_observability_ai_telemetry;
  "platform/observability/wide_events": typeof platform_observability_wide_events;
  "platform/random/shuffle": typeof platform_random_shuffle;
  practice: typeof practice;
  practiceActions: typeof practiceActions;
  pushNotifications: typeof pushNotifications;
  pushSubscriptions: typeof pushSubscriptions;
  readingActions: typeof readingActions;
  readingImportActions: typeof readingImportActions;
  readingImportHttp: typeof readingImportHttp;
  readingImports: typeof readingImports;
  readingLab: typeof readingLab;
  readingLabActions: typeof readingLabActions;
  readingLabSeeds: typeof readingLabSeeds;
  readingScheduler: typeof readingScheduler;
  readings: typeof readings;
  roleplay: typeof roleplay;
  roleplayActions: typeof roleplayActions;
  schemaValidators: typeof schemaValidators;
  settings: typeof settings;
  terms: typeof terms;
  users: typeof users;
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
