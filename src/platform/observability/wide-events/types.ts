/**
 * Event types for different user flows
 */
export type WideEventType =
  | "examination"
  | "catch_up_completed"
  | "catch_up_recap_requested"
  | "catch_up_journey_enrolled"
  | "catch_up_journey_updated"
  | "catch_up_started"
  | "catch_up_paused"
  | "catch_up_reminder_enqueued"
  | "catch_up_reminder_dispatch"
  | "catch_up_interaction"
  | "journey_invitation_interaction"
  // Application Lifecycle
  | "application_load"
  | "route_view"
  | "learning_activity_progress_check"
  | "learning_plan_completion_celebration"
  | "client_error"
  | "user_created"
  | "onboarding_completed"
  | "profile_updated"
  | "learning_profile_created"
  | "learning_profile_activated"
  | "learning_profile_setup_completed"
  | "learning_profile_updated"
  | "partner_created"
  | "partner_setup_completed"
  | "partner_setup_failed"
  | "partner_edited"
  | "partner_message_sent"
  | "partner_reply_generated"
  | "partner_reply_failed"
  | "daily_mood_check_in"
  | "learning_profile_preparation"
  | "commitment_flow_view"
  | "commitment_beat_view"
  | "commitment_signed"
  | "getting_ready_view"
  | "getting_ready_reveal"
  | "getting_ready_first_action"
  | "coach_schedule_create"
  | "coach_schedule_update"
  | "coach_schedule_flow_view"
  | "coach_schedule_step_view"
  | "coach_schedule_preview"
  | "coach_schedule_review"
  | "coach_appointment_cancel"
  | "coach_appointment_reschedule"
  | "coach_appointment_restore"
  | "coach_limited_chat_start"
  | "coach_push_enrollment"
  | "coach_reminder_email_enqueue"
  | "coach_reminder_push_delivery"
  | "settings_updated"
  | "digest_interests_updated"
  // Content Generation
  | "content_generation"
  | "daily_digest_generation"
  | "reading_import"
  // Content Reading
  | "content_read_start"
  | "content_read_complete"
  | "reading_bookmark_change"
  | "reading_title_update"
  | "reading_restore"
  | "reading_delete_undo"
  | "reading_delete"
  // Practice Sessions
  | "practice_session_start"
  | "practice_preparation"
  | "practice_session_complete"
  | "practice_session_unavailable"
  | "practice_task_complete"
  | "everyday_1000_interaction"
  | "everyday_1000_activate"
  | "everyday_1000_step_complete"
  | "lock_in_start"
  | "lock_in_extend"
  | "lock_in_stop"
  | "lock_in_keep_going"
  | "lock_in_finale_done"
  | "make_challenge"
  | "everyday_1000_priority_unlock"
  | "everyday_1000_complete"
  // Term Management
  | "term_add"
  | "term_meaning_add"
  | "term_update"
  | "term_favorite_change"
  | "term_archive"
  | "term_delete"
  | "phrase_pack_save"
  | "phrase_pack_generation"
  | "initial_terms_prepared"
  // AI Calls
  | "translation_request"
  | "transcription_request"
  | "tts_playback"
  | "tts_playback_control"
  // Chat
  | "chat_session_create"
  | "chat_message_send"
  | "chat_quick_action"
  | "chat_suggestion_select"
  | "chat_focus_attach"
  | "chat_focus_remove"
  | "chat_focus_opening"
  | "conversation_recall_index"
  | "learner_portrait_refresh"
  | "omnipresent_coach_interaction"
  | "life_episode_interaction"
  | "omnipresent_coach_continue"
  | "proactive_l2_invitation"
  | "production_assistance"
  | "learning_plan_agreed"
  | "learning_plan_target_date_changed"
  | "learning_plan_restarted"
  | "learning_goal_attempt_reported"
  | "learning_plan_reminder_email"
  | "learning_plan_reminder_dispatch"
  | "plan_with_l2_interaction"
  // Roleplay
  | "roleplay_scenario_generate"
  | "roleplay_session_start"
  | "roleplay_session_complete"
  | "roleplay_turn_generate"
  | "roleplay_coach_turn"
  | "roleplay_situation_read"
  | "roleplay_review_generate"
  | "roleplay_situation_suggest"
  // Reading Lab
  | "reading_lab_generate"
  | "reading_lab_consume"
  | "reading_lab_start_reading"
  | "reading_lab_comprehension_reflect"
  | "reading_lab_interaction"
  // Scene Description
  | "scene_description_generate"
  | "scene_description_review_generate"
  | "scene_description_session_complete"
  | "scene_description_interaction"
  // Guided Learning
  | "guided_learning_start"
  | "guided_learning_turn"
  | "guided_learning_review_generate"
  | "guided_learning_lesson_notes"
  | "guided_learning_lifecycle"
  // Speaking
  | "speaking_session_admission"
  | "speaking_external_export"
  | "speaking_external_import"
  | "speaking_session_final"
  | "speaking_session_observation_recovered"
  | "speaking_session_failure"
  | "speaking_session_admission_denied"
  | "speaking_delegated_response_observed"
  // Learning plan compatibility events
  | "mastery_plan_create"
  | "mastery_mission_open"
  | "mastery_mission_complete"
  | "mastery_mission_swap"
  | "mastery_missions_add"
  | "learning_plan_policy_decision"
  | "learning_activity_evidence_record"
  | "outside_l2_exposure_logged"
  | "outside_l2_exposure_removed";

/**
 * Base wide event structure following the wide event philosophy.
 * All fields are optional except core identification.
 */
export interface WideEvent {
  // Identification
  "event.type": WideEventType;
  "event.id": string;
  "event.timestamp": string;
  main: true;
  sample_rate: number;

  // Service Context
  "service.name": string;
  "service.environment": "development" | "production";
  "service.version": string;

  // User Context
  "user.id"?: string;
  "user.proficiency"?: number;
  "user.persona"?: number;
  "user.domains"?: string[];
  "user.target_language"?: string;

  // Timing
  duration_ms?: number;

  // Outcome
  success?: boolean;
  error?: boolean;
  "error.message"?: string;
  "error.type"?: string;
  "exception.slug"?: string;
  "exception.type"?: string;

  // Allow any additional fields for high dimensionality
  [key: string]: string | number | boolean | string[] | undefined;
}

/**
 * Pluggable sink interface for event destinations.
 * Sinks receive events and handle them (console, analytics, etc.)
 */
export interface WideEventSink {
  /**
   * Send an event to this sink.
   * Should not throw - handle errors internally.
   */
  send(event: WideEvent): void | Promise<void>;

  /**
   * Flush any pending events (for batch sinks).
   */
  flush?(): Promise<void>;
}

/**
 * Configuration for the wide event system.
 */
export interface WideEventConfig {
  /** Whether wide events are enabled */
  enabled: boolean;
  /** Service name to attach to all events */
  serviceName: string;
  /** Service version */
  serviceVersion: string;
  /** Active sinks to send events to */
  sinks: WideEventSink[];
}
