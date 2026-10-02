/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as domains_access_access_plans_interface from "../domains/access/access_plans_interface.js";
import type * as domains_access_admin_access_interface from "../domains/access/admin_access_interface.js";
import type * as domains_access_ai_model_policy from "../domains/access/ai_model_policy.js";
import type * as domains_access_authorization from "../domains/access/authorization.js";
import type * as domains_access_plans from "../domains/access/plans.js";
import type * as domains_coach_access_access from "../domains/coach_access/access.js";
import type * as domains_coach_access_ai_usage_interface from "../domains/coach_access/ai_usage_interface.js";
import type * as domains_coach_access_appointment_history from "../domains/coach_access/appointment_history.js";
import type * as domains_coach_access_appointment_scheduler_interface from "../domains/coach_access/appointment_scheduler_interface.js";
import type * as domains_coach_access_appointments from "../domains/coach_access/appointments.js";
import type * as domains_coach_access_availability_interface from "../domains/coach_access/availability_interface.js";
import type * as domains_coach_access_capabilities from "../domains/coach_access/capabilities.js";
import type * as domains_coach_access_claims from "../domains/coach_access/claims.js";
import type * as domains_coach_access_interface from "../domains/coach_access/interface.js";
import type * as domains_coach_access_notification_consent from "../domains/coach_access/notification_consent.js";
import type * as domains_coach_access_policies_interface from "../domains/coach_access/policies_interface.js";
import type * as domains_coach_access_policy from "../domains/coach_access/policy.js";
import type * as domains_coach_access_policy_definitions from "../domains/coach_access/policy_definitions.js";
import type * as domains_coach_access_reminder_actions_interface from "../domains/coach_access/reminder_actions_interface.js";
import type * as domains_coach_access_reminder_copy from "../domains/coach_access/reminder_copy.js";
import type * as domains_coach_access_reminder_policy from "../domains/coach_access/reminder_policy.js";
import type * as domains_coach_access_reminders_interface from "../domains/coach_access/reminders_interface.js";
import type * as domains_coach_access_schedule from "../domains/coach_access/schedule.js";
import type * as domains_coach_access_schedule_review from "../domains/coach_access/schedule_review.js";
import type * as domains_coach_access_schedule_review_interface from "../domains/coach_access/schedule_review_interface.js";
import type * as domains_coach_access_setup from "../domains/coach_access/setup.js";
import type * as domains_coach_access_speaking_budget from "../domains/coach_access/speaking_budget.js";
import type * as domains_coaching_actions_interface from "../domains/coaching/actions_interface.js";
import type * as domains_coaching_briefs from "../domains/coaching/briefs.js";
import type * as domains_coaching_briefs_interface from "../domains/coaching/briefs_interface.js";
import type * as domains_coaching_chat_home_interface from "../domains/coaching/chat_home_interface.js";
import type * as domains_coaching_conversation_images_interface from "../domains/coaching/conversation_images_interface.js";
import type * as domains_coaching_focus from "../domains/coaching/focus.js";
import type * as domains_coaching_general_conversations_interface from "../domains/coaching/general_conversations_interface.js";
import type * as domains_coaching_home_surface_context from "../domains/coaching/home_surface_context.js";
import type * as domains_coaching_interface from "../domains/coaching/interface.js";
import type * as domains_coaching_production_assistance_actions_interface from "../domains/coaching/production_assistance_actions_interface.js";
import type * as domains_coaching_recall_actions from "../domains/coaching/recall/actions.js";
import type * as domains_coaching_recall_interface from "../domains/coaching/recall/interface.js";
import type * as domains_coaching_recall_policy from "../domains/coaching/recall/policy.js";
import type * as domains_coaching_recall_retrieval from "../domains/coaching/recall/retrieval.js";
import type * as domains_coaching_reply from "../domains/coaching/reply.js";
import type * as domains_coaching_sessions from "../domains/coaching/sessions.js";
import type * as domains_coaching_surface_context from "../domains/coaching/surface_context.js";
import type * as domains_coaching_surface_turn_prep_interface from "../domains/coaching/surface_turn_prep_interface.js";
import type * as domains_coaching_turns from "../domains/coaching/turns.js";
import type * as domains_guided_learning_actions_interface from "../domains/guided_learning/actions_interface.js";
import type * as domains_guided_learning_communication_topic from "../domains/guided_learning/communication_topic.js";
import type * as domains_guided_learning_interface from "../domains/guided_learning/interface.js";
import type * as domains_guided_learning_lesson_notes from "../domains/guided_learning/lesson_notes.js";
import type * as domains_guided_learning_memory from "../domains/guided_learning/memory.js";
import type * as domains_guided_learning_scoped_review from "../domains/guided_learning/scoped_review.js";
import type * as domains_guided_learning_sessions from "../domains/guided_learning/sessions.js";
import type * as domains_identity_interface from "../domains/identity/interface.js";
import type * as domains_identity_settings_interface from "../domains/identity/settings_interface.js";
import type * as domains_learner_state_battery from "../domains/learner_state/battery.js";
import type * as domains_learner_state_interface from "../domains/learner_state/interface.js";
import type * as domains_learner_state_model from "../domains/learner_state/model.js";
import type * as domains_learner_state_mood_interface from "../domains/learner_state/mood_interface.js";
import type * as domains_learner_state_snapshot from "../domains/learner_state/snapshot.js";
import type * as domains_learning_plan_activities from "../domains/learning_plan/activities.js";
import type * as domains_learning_plan_activity_catalog from "../domains/learning_plan/activity_catalog.js";
import type * as domains_learning_plan_activity_evidence from "../domains/learning_plan/activity_evidence.js";
import type * as domains_learning_plan_activity_history from "../domains/learning_plan/activity_history.js";
import type * as domains_learning_plan_activity_identity from "../domains/learning_plan/activity_identity.js";
import type * as domains_learning_plan_addressed_commitments from "../domains/learning_plan/addressed_commitments.js";
import type * as domains_learning_plan_availability from "../domains/learning_plan/availability.js";
import type * as domains_learning_plan_coach_appointments from "../domains/learning_plan/coach_appointments.js";
import type * as domains_learning_plan_commitment_reminder_actions_interface from "../domains/learning_plan/commitment_reminder_actions_interface.js";
import type * as domains_learning_plan_commitment_reminder_dispatch from "../domains/learning_plan/commitment_reminder_dispatch.js";
import type * as domains_learning_plan_commitment_reminders_interface from "../domains/learning_plan/commitment_reminders_interface.js";
import type * as domains_learning_plan_completed_activities from "../domains/learning_plan/completed_activities.js";
import type * as domains_learning_plan_everyday_activity from "../domains/learning_plan/everyday_activity.js";
import type * as domains_learning_plan_evidence from "../domains/learning_plan/evidence.js";
import type * as domains_learning_plan_exposure_interface from "../domains/learning_plan/exposure_interface.js";
import type * as domains_learning_plan_interface from "../domains/learning_plan/interface.js";
import type * as domains_learning_plan_learning_focus from "../domains/learning_plan/learning_focus.js";
import type * as domains_learning_plan_learning_focus_interface from "../domains/learning_plan/learning_focus_interface.js";
import type * as domains_learning_plan_level_readiness from "../domains/learning_plan/level_readiness.js";
import type * as domains_learning_plan_overview from "../domains/learning_plan/overview.js";
import type * as domains_learning_plan_plan_awareness from "../domains/learning_plan/plan_awareness.js";
import type * as domains_learning_plan_plan_status from "../domains/learning_plan/plan_status.js";
import type * as domains_learning_plan_plan_with_l2_actions_interface from "../domains/learning_plan/plan_with_l2_actions_interface.js";
import type * as domains_learning_plan_planner from "../domains/learning_plan/planner.js";
import type * as domains_learning_plan_planning_interface from "../domains/learning_plan/planning_interface.js";
import type * as domains_learning_plan_planning_validators from "../domains/learning_plan/planning_validators.js";
import type * as domains_learning_plan_policy from "../domains/learning_plan/policy.js";
import type * as domains_learning_plan_preferences from "../domains/learning_plan/preferences.js";
import type * as domains_learning_plan_speaking_activity from "../domains/learning_plan/speaking_activity.js";
import type * as domains_learning_plan_speaking_participation from "../domains/learning_plan/speaking_participation.js";
import type * as domains_learning_plan_state from "../domains/learning_plan/state.js";
import type * as domains_learning_profile_commitment_narration_actions_interface from "../domains/learning_profile/commitment_narration_actions_interface.js";
import type * as domains_learning_profile_commitment_narration_interface from "../domains/learning_profile/commitment_narration_interface.js";
import type * as domains_learning_profile_desired_language_self from "../domains/learning_profile/desired_language_self.js";
import type * as domains_learning_profile_interests from "../domains/learning_profile/interests.js";
import type * as domains_learning_profile_interface from "../domains/learning_profile/interface.js";
import type * as domains_learning_profile_language_archetype from "../domains/learning_profile/language_archetype.js";
import type * as domains_learning_profile_ownership from "../domains/learning_profile/ownership.js";
import type * as domains_learning_profile_preparation from "../domains/learning_profile/preparation.js";
import type * as domains_learning_profile_preparation_actions_interface from "../domains/learning_profile/preparation_actions_interface.js";
import type * as domains_learning_profile_preparation_interface from "../domains/learning_profile/preparation_interface.js";
import type * as domains_learning_profile_projection from "../domains/learning_profile/projection.js";
import type * as domains_practice_actions_interface from "../domains/practice/actions_interface.js";
import type * as domains_practice_coach_context from "../domains/practice/coach_context.js";
import type * as domains_practice_interface from "../domains/practice/interface.js";
import type * as domains_practice_results from "../domains/practice/results.js";
import type * as domains_practice_selection from "../domains/practice/selection.js";
import type * as domains_practice_partners_actions_interface from "../domains/practice_partners/actions_interface.js";
import type * as domains_practice_partners_interface from "../domains/practice_partners/interface.js";
import type * as domains_practice_partners_personality from "../domains/practice_partners/personality.js";
import type * as domains_practice_partners_policy from "../domains/practice_partners/policy.js";
import type * as domains_reading_actions_interface from "../domains/reading/actions_interface.js";
import type * as domains_reading_chat_home_summary from "../domains/reading/chat_home_summary.js";
import type * as domains_reading_coach_context from "../domains/reading/coach_context.js";
import type * as domains_reading_gloss_actions_interface from "../domains/reading/gloss_actions_interface.js";
import type * as domains_reading_gloss_interface from "../domains/reading/gloss_interface.js";
import type * as domains_reading_import_actions_interface from "../domains/reading/import_actions_interface.js";
import type * as domains_reading_import_http_interface from "../domains/reading/import_http_interface.js";
import type * as domains_reading_import_interface from "../domains/reading/import_interface.js";
import type * as domains_reading_interface from "../domains/reading/interface.js";
import type * as domains_reading_lab_actions_interface from "../domains/reading/lab_actions_interface.js";
import type * as domains_reading_lab_interface from "../domains/reading/lab_interface.js";
import type * as domains_reading_lab_seeds_interface from "../domains/reading/lab_seeds_interface.js";
import type * as domains_reading_lab_session from "../domains/reading/lab_session.js";
import type * as domains_reading_progress from "../domains/reading/progress.js";
import type * as domains_reading_reading_level_policy from "../domains/reading/reading_level_policy.js";
import type * as domains_reading_repository from "../domains/reading/repository.js";
import type * as domains_reading_scheduler_interface from "../domains/reading/scheduler_interface.js";
import type * as domains_roleplay_actions_interface from "../domains/roleplay/actions_interface.js";
import type * as domains_roleplay_interface from "../domains/roleplay/interface.js";
import type * as domains_roleplay_planning from "../domains/roleplay/planning.js";
import type * as domains_roleplay_sessions from "../domains/roleplay/sessions.js";
import type * as domains_scene_description_actions_interface from "../domains/scene_description/actions_interface.js";
import type * as domains_scene_description_interface from "../domains/scene_description/interface.js";
import type * as domains_scene_description_sessions from "../domains/scene_description/sessions.js";
import type * as domains_speaking_actions_interface from "../domains/speaking/actions_interface.js";
import type * as domains_speaking_interface from "../domains/speaking/interface.js";
import type * as domains_speaking_live_session_configuration from "../domains/speaking/live_session_configuration.js";
import type * as domains_speaking_model from "../domains/speaking/model.js";
import type * as domains_speaking_observer_work from "../domains/speaking/observer_work.js";
import type * as domains_speaking_sessions from "../domains/speaking/sessions.js";
import type * as domains_vocabulary_chat_home_summary from "../domains/vocabulary/chat_home_summary.js";
import type * as domains_vocabulary_coach_context from "../domains/vocabulary/coach_context.js";
import type * as domains_vocabulary_everyday_journey from "../domains/vocabulary/everyday_journey.js";
import type * as domains_vocabulary_interface from "../domains/vocabulary/interface.js";
import type * as domains_vocabulary_meanings from "../domains/vocabulary/meanings.js";
import type * as domains_vocabulary_phrase_pack_actions_interface from "../domains/vocabulary/phrase_pack_actions_interface.js";
import type * as domains_vocabulary_policy from "../domains/vocabulary/policy.js";
import type * as domains_vocabulary_preparation from "../domains/vocabulary/preparation.js";
import type * as domains_vocabulary_review from "../domains/vocabulary/review.js";
import type * as http from "../http.js";
import type * as migrations from "../migrations.js";
import type * as platform_ai_access from "../platform/ai/access.js";
import type * as platform_ai_coach_turn from "../platform/ai/coach_turn.js";
import type * as platform_ai_embeddings from "../platform/ai/embeddings.js";
import type * as platform_ai_general_conversation from "../platform/ai/general_conversation.js";
import type * as platform_ai_guided_learning from "../platform/ai/guided_learning.js";
import type * as platform_ai_image_generation from "../platform/ai/image_generation.js";
import type * as platform_ai_interface from "../platform/ai/interface.js";
import type * as platform_ai_live from "../platform/ai/live.js";
import type * as platform_ai_models from "../platform/ai/models.js";
import type * as platform_ai_phrase_pack from "../platform/ai/phrase_pack.js";
import type * as platform_ai_reading_generation from "../platform/ai/reading_generation.js";
import type * as platform_ai_reading_import from "../platform/ai/reading_import.js";
import type * as platform_ai_reading_lab from "../platform/ai/reading_lab.js";
import type * as platform_ai_service from "../platform/ai/service.js";
import type * as platform_notifications_coach_appointment_email from "../platform/notifications/coach_appointment_email.js";
import type * as platform_notifications_email from "../platform/notifications/email.js";
import type * as platform_notifications_learning_plan_reminder_email from "../platform/notifications/learning_plan_reminder_email.js";
import type * as platform_notifications_push from "../platform/notifications/push.js";
import type * as platform_notifications_push_notifications_interface from "../platform/notifications/push_notifications_interface.js";
import type * as platform_notifications_push_subscriptions_interface from "../platform/notifications/push_subscriptions_interface.js";
import type * as platform_observability_ai_telemetry from "../platform/observability/ai_telemetry.js";
import type * as platform_observability_ai_telemetry_core_adapters_posthog from "../platform/observability/ai_telemetry_core/adapters/posthog.js";
import type * as platform_observability_ai_telemetry_core_index from "../platform/observability/ai_telemetry_core/index.js";
import type * as platform_observability_ai_telemetry_core_sanitization from "../platform/observability/ai_telemetry_core/sanitization.js";
import type * as platform_observability_ai_telemetry_core_types from "../platform/observability/ai_telemetry_core/types.js";
import type * as platform_observability_interface from "../platform/observability/interface.js";
import type * as platform_observability_wide_events from "../platform/observability/wide_events.js";
import type * as platform_random_shuffle from "../platform/random/shuffle.js";
import type * as platform_time_local_calendar from "../platform/time/local_calendar.js";
import type * as schemaValidators from "../schemaValidators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  "domains/access/access_plans_interface": typeof domains_access_access_plans_interface;
  "domains/access/admin_access_interface": typeof domains_access_admin_access_interface;
  "domains/access/ai_model_policy": typeof domains_access_ai_model_policy;
  "domains/access/authorization": typeof domains_access_authorization;
  "domains/access/plans": typeof domains_access_plans;
  "domains/coach_access/access": typeof domains_coach_access_access;
  "domains/coach_access/ai_usage_interface": typeof domains_coach_access_ai_usage_interface;
  "domains/coach_access/appointment_history": typeof domains_coach_access_appointment_history;
  "domains/coach_access/appointment_scheduler_interface": typeof domains_coach_access_appointment_scheduler_interface;
  "domains/coach_access/appointments": typeof domains_coach_access_appointments;
  "domains/coach_access/availability_interface": typeof domains_coach_access_availability_interface;
  "domains/coach_access/capabilities": typeof domains_coach_access_capabilities;
  "domains/coach_access/claims": typeof domains_coach_access_claims;
  "domains/coach_access/interface": typeof domains_coach_access_interface;
  "domains/coach_access/notification_consent": typeof domains_coach_access_notification_consent;
  "domains/coach_access/policies_interface": typeof domains_coach_access_policies_interface;
  "domains/coach_access/policy": typeof domains_coach_access_policy;
  "domains/coach_access/policy_definitions": typeof domains_coach_access_policy_definitions;
  "domains/coach_access/reminder_actions_interface": typeof domains_coach_access_reminder_actions_interface;
  "domains/coach_access/reminder_copy": typeof domains_coach_access_reminder_copy;
  "domains/coach_access/reminder_policy": typeof domains_coach_access_reminder_policy;
  "domains/coach_access/reminders_interface": typeof domains_coach_access_reminders_interface;
  "domains/coach_access/schedule": typeof domains_coach_access_schedule;
  "domains/coach_access/schedule_review": typeof domains_coach_access_schedule_review;
  "domains/coach_access/schedule_review_interface": typeof domains_coach_access_schedule_review_interface;
  "domains/coach_access/setup": typeof domains_coach_access_setup;
  "domains/coach_access/speaking_budget": typeof domains_coach_access_speaking_budget;
  "domains/coaching/actions_interface": typeof domains_coaching_actions_interface;
  "domains/coaching/briefs": typeof domains_coaching_briefs;
  "domains/coaching/briefs_interface": typeof domains_coaching_briefs_interface;
  "domains/coaching/chat_home_interface": typeof domains_coaching_chat_home_interface;
  "domains/coaching/conversation_images_interface": typeof domains_coaching_conversation_images_interface;
  "domains/coaching/focus": typeof domains_coaching_focus;
  "domains/coaching/general_conversations_interface": typeof domains_coaching_general_conversations_interface;
  "domains/coaching/home_surface_context": typeof domains_coaching_home_surface_context;
  "domains/coaching/interface": typeof domains_coaching_interface;
  "domains/coaching/production_assistance_actions_interface": typeof domains_coaching_production_assistance_actions_interface;
  "domains/coaching/recall/actions": typeof domains_coaching_recall_actions;
  "domains/coaching/recall/interface": typeof domains_coaching_recall_interface;
  "domains/coaching/recall/policy": typeof domains_coaching_recall_policy;
  "domains/coaching/recall/retrieval": typeof domains_coaching_recall_retrieval;
  "domains/coaching/reply": typeof domains_coaching_reply;
  "domains/coaching/sessions": typeof domains_coaching_sessions;
  "domains/coaching/surface_context": typeof domains_coaching_surface_context;
  "domains/coaching/surface_turn_prep_interface": typeof domains_coaching_surface_turn_prep_interface;
  "domains/coaching/turns": typeof domains_coaching_turns;
  "domains/guided_learning/actions_interface": typeof domains_guided_learning_actions_interface;
  "domains/guided_learning/communication_topic": typeof domains_guided_learning_communication_topic;
  "domains/guided_learning/interface": typeof domains_guided_learning_interface;
  "domains/guided_learning/lesson_notes": typeof domains_guided_learning_lesson_notes;
  "domains/guided_learning/memory": typeof domains_guided_learning_memory;
  "domains/guided_learning/scoped_review": typeof domains_guided_learning_scoped_review;
  "domains/guided_learning/sessions": typeof domains_guided_learning_sessions;
  "domains/identity/interface": typeof domains_identity_interface;
  "domains/identity/settings_interface": typeof domains_identity_settings_interface;
  "domains/learner_state/battery": typeof domains_learner_state_battery;
  "domains/learner_state/interface": typeof domains_learner_state_interface;
  "domains/learner_state/model": typeof domains_learner_state_model;
  "domains/learner_state/mood_interface": typeof domains_learner_state_mood_interface;
  "domains/learner_state/snapshot": typeof domains_learner_state_snapshot;
  "domains/learning_plan/activities": typeof domains_learning_plan_activities;
  "domains/learning_plan/activity_catalog": typeof domains_learning_plan_activity_catalog;
  "domains/learning_plan/activity_evidence": typeof domains_learning_plan_activity_evidence;
  "domains/learning_plan/activity_history": typeof domains_learning_plan_activity_history;
  "domains/learning_plan/activity_identity": typeof domains_learning_plan_activity_identity;
  "domains/learning_plan/addressed_commitments": typeof domains_learning_plan_addressed_commitments;
  "domains/learning_plan/availability": typeof domains_learning_plan_availability;
  "domains/learning_plan/coach_appointments": typeof domains_learning_plan_coach_appointments;
  "domains/learning_plan/commitment_reminder_actions_interface": typeof domains_learning_plan_commitment_reminder_actions_interface;
  "domains/learning_plan/commitment_reminder_dispatch": typeof domains_learning_plan_commitment_reminder_dispatch;
  "domains/learning_plan/commitment_reminders_interface": typeof domains_learning_plan_commitment_reminders_interface;
  "domains/learning_plan/completed_activities": typeof domains_learning_plan_completed_activities;
  "domains/learning_plan/everyday_activity": typeof domains_learning_plan_everyday_activity;
  "domains/learning_plan/evidence": typeof domains_learning_plan_evidence;
  "domains/learning_plan/exposure_interface": typeof domains_learning_plan_exposure_interface;
  "domains/learning_plan/interface": typeof domains_learning_plan_interface;
  "domains/learning_plan/learning_focus": typeof domains_learning_plan_learning_focus;
  "domains/learning_plan/learning_focus_interface": typeof domains_learning_plan_learning_focus_interface;
  "domains/learning_plan/level_readiness": typeof domains_learning_plan_level_readiness;
  "domains/learning_plan/overview": typeof domains_learning_plan_overview;
  "domains/learning_plan/plan_awareness": typeof domains_learning_plan_plan_awareness;
  "domains/learning_plan/plan_status": typeof domains_learning_plan_plan_status;
  "domains/learning_plan/plan_with_l2_actions_interface": typeof domains_learning_plan_plan_with_l2_actions_interface;
  "domains/learning_plan/planner": typeof domains_learning_plan_planner;
  "domains/learning_plan/planning_interface": typeof domains_learning_plan_planning_interface;
  "domains/learning_plan/planning_validators": typeof domains_learning_plan_planning_validators;
  "domains/learning_plan/policy": typeof domains_learning_plan_policy;
  "domains/learning_plan/preferences": typeof domains_learning_plan_preferences;
  "domains/learning_plan/speaking_activity": typeof domains_learning_plan_speaking_activity;
  "domains/learning_plan/speaking_participation": typeof domains_learning_plan_speaking_participation;
  "domains/learning_plan/state": typeof domains_learning_plan_state;
  "domains/learning_profile/commitment_narration_actions_interface": typeof domains_learning_profile_commitment_narration_actions_interface;
  "domains/learning_profile/commitment_narration_interface": typeof domains_learning_profile_commitment_narration_interface;
  "domains/learning_profile/desired_language_self": typeof domains_learning_profile_desired_language_self;
  "domains/learning_profile/interests": typeof domains_learning_profile_interests;
  "domains/learning_profile/interface": typeof domains_learning_profile_interface;
  "domains/learning_profile/language_archetype": typeof domains_learning_profile_language_archetype;
  "domains/learning_profile/ownership": typeof domains_learning_profile_ownership;
  "domains/learning_profile/preparation": typeof domains_learning_profile_preparation;
  "domains/learning_profile/preparation_actions_interface": typeof domains_learning_profile_preparation_actions_interface;
  "domains/learning_profile/preparation_interface": typeof domains_learning_profile_preparation_interface;
  "domains/learning_profile/projection": typeof domains_learning_profile_projection;
  "domains/practice/actions_interface": typeof domains_practice_actions_interface;
  "domains/practice/coach_context": typeof domains_practice_coach_context;
  "domains/practice/interface": typeof domains_practice_interface;
  "domains/practice/results": typeof domains_practice_results;
  "domains/practice/selection": typeof domains_practice_selection;
  "domains/practice_partners/actions_interface": typeof domains_practice_partners_actions_interface;
  "domains/practice_partners/interface": typeof domains_practice_partners_interface;
  "domains/practice_partners/personality": typeof domains_practice_partners_personality;
  "domains/practice_partners/policy": typeof domains_practice_partners_policy;
  "domains/reading/actions_interface": typeof domains_reading_actions_interface;
  "domains/reading/chat_home_summary": typeof domains_reading_chat_home_summary;
  "domains/reading/coach_context": typeof domains_reading_coach_context;
  "domains/reading/gloss_actions_interface": typeof domains_reading_gloss_actions_interface;
  "domains/reading/gloss_interface": typeof domains_reading_gloss_interface;
  "domains/reading/import_actions_interface": typeof domains_reading_import_actions_interface;
  "domains/reading/import_http_interface": typeof domains_reading_import_http_interface;
  "domains/reading/import_interface": typeof domains_reading_import_interface;
  "domains/reading/interface": typeof domains_reading_interface;
  "domains/reading/lab_actions_interface": typeof domains_reading_lab_actions_interface;
  "domains/reading/lab_interface": typeof domains_reading_lab_interface;
  "domains/reading/lab_seeds_interface": typeof domains_reading_lab_seeds_interface;
  "domains/reading/lab_session": typeof domains_reading_lab_session;
  "domains/reading/progress": typeof domains_reading_progress;
  "domains/reading/reading_level_policy": typeof domains_reading_reading_level_policy;
  "domains/reading/repository": typeof domains_reading_repository;
  "domains/reading/scheduler_interface": typeof domains_reading_scheduler_interface;
  "domains/roleplay/actions_interface": typeof domains_roleplay_actions_interface;
  "domains/roleplay/interface": typeof domains_roleplay_interface;
  "domains/roleplay/planning": typeof domains_roleplay_planning;
  "domains/roleplay/sessions": typeof domains_roleplay_sessions;
  "domains/scene_description/actions_interface": typeof domains_scene_description_actions_interface;
  "domains/scene_description/interface": typeof domains_scene_description_interface;
  "domains/scene_description/sessions": typeof domains_scene_description_sessions;
  "domains/speaking/actions_interface": typeof domains_speaking_actions_interface;
  "domains/speaking/interface": typeof domains_speaking_interface;
  "domains/speaking/live_session_configuration": typeof domains_speaking_live_session_configuration;
  "domains/speaking/model": typeof domains_speaking_model;
  "domains/speaking/observer_work": typeof domains_speaking_observer_work;
  "domains/speaking/sessions": typeof domains_speaking_sessions;
  "domains/vocabulary/chat_home_summary": typeof domains_vocabulary_chat_home_summary;
  "domains/vocabulary/coach_context": typeof domains_vocabulary_coach_context;
  "domains/vocabulary/everyday_journey": typeof domains_vocabulary_everyday_journey;
  "domains/vocabulary/interface": typeof domains_vocabulary_interface;
  "domains/vocabulary/meanings": typeof domains_vocabulary_meanings;
  "domains/vocabulary/phrase_pack_actions_interface": typeof domains_vocabulary_phrase_pack_actions_interface;
  "domains/vocabulary/policy": typeof domains_vocabulary_policy;
  "domains/vocabulary/preparation": typeof domains_vocabulary_preparation;
  "domains/vocabulary/review": typeof domains_vocabulary_review;
  http: typeof http;
  migrations: typeof migrations;
  "platform/ai/access": typeof platform_ai_access;
  "platform/ai/coach_turn": typeof platform_ai_coach_turn;
  "platform/ai/embeddings": typeof platform_ai_embeddings;
  "platform/ai/general_conversation": typeof platform_ai_general_conversation;
  "platform/ai/guided_learning": typeof platform_ai_guided_learning;
  "platform/ai/image_generation": typeof platform_ai_image_generation;
  "platform/ai/interface": typeof platform_ai_interface;
  "platform/ai/live": typeof platform_ai_live;
  "platform/ai/models": typeof platform_ai_models;
  "platform/ai/phrase_pack": typeof platform_ai_phrase_pack;
  "platform/ai/reading_generation": typeof platform_ai_reading_generation;
  "platform/ai/reading_import": typeof platform_ai_reading_import;
  "platform/ai/reading_lab": typeof platform_ai_reading_lab;
  "platform/ai/service": typeof platform_ai_service;
  "platform/notifications/coach_appointment_email": typeof platform_notifications_coach_appointment_email;
  "platform/notifications/email": typeof platform_notifications_email;
  "platform/notifications/learning_plan_reminder_email": typeof platform_notifications_learning_plan_reminder_email;
  "platform/notifications/push": typeof platform_notifications_push;
  "platform/notifications/push_notifications_interface": typeof platform_notifications_push_notifications_interface;
  "platform/notifications/push_subscriptions_interface": typeof platform_notifications_push_subscriptions_interface;
  "platform/observability/ai_telemetry": typeof platform_observability_ai_telemetry;
  "platform/observability/ai_telemetry_core/adapters/posthog": typeof platform_observability_ai_telemetry_core_adapters_posthog;
  "platform/observability/ai_telemetry_core/index": typeof platform_observability_ai_telemetry_core_index;
  "platform/observability/ai_telemetry_core/sanitization": typeof platform_observability_ai_telemetry_core_sanitization;
  "platform/observability/ai_telemetry_core/types": typeof platform_observability_ai_telemetry_core_types;
  "platform/observability/interface": typeof platform_observability_interface;
  "platform/observability/wide_events": typeof platform_observability_wide_events;
  "platform/random/shuffle": typeof platform_random_shuffle;
  "platform/time/local_calendar": typeof platform_time_local_calendar;
  schemaValidators: typeof schemaValidators;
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
