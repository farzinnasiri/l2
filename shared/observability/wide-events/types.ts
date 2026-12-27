export type WideEventType =
  | "examination"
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
  | "level_check_saved"
  | "level_sample"
  | "learning_profile_updated"
  | "daily_mood_check_in"
  | "learning_profile_preparation"
  | "commitment_flow_view"
  | "commitment_beat_view"
  | "commitment_signed"
  | "getting_ready_view"
  | "getting_ready_reveal"
  | "getting_ready_first_action"
  | "coach_limited_chat_start"
  | "settings_updated"
  | "digest_interests_updated"
  | "content_generation"
  | "reading_import"
  | "content_read_start"
  | "content_read_complete"
  | "reading_bookmark_change"
  | "reading_title_update"
  | "reading_restore"
  | "reading_delete_undo"
  | "reading_delete"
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
  | "challenge_exam_started"
  | "make_challenge"
  | "everyday_1000_priority_unlock"
  | "everyday_1000_complete"
  | "term_add"
  | "term_meaning_add"
  | "term_update"
  | "term_favorite_change"
  | "term_archive"
  | "term_delete"
  | "phrase_pack_save"
  | "phrase_pack_generation"
  | "initial_terms_prepared"
  | "translation_request"
  | "transcription_request"
  | "pronunciation_assessment"
  | "notification_send"
  | "notification_reply"
  | "tts_playback"
  | "tts_playback_control"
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
  | "roleplay_scenario_generate"
  | "roleplay_session_start"
  | "roleplay_session_complete"
  | "roleplay_turn_generate"
  | "roleplay_coach_turn"
  | "roleplay_situation_read"
  | "roleplay_review_generate"
  | "roleplay_situation_suggest"
  | "reading_lab_generate"
  | "reading_lab_consume"
  | "reading_lab_start_reading"
  | "reading_lab_comprehension_reflect"
  | "reading_lab_interaction"
  | "scene_description_generate"
  | "scene_description_photo_details"
  | "scene_description_opened"
  | "scene_description_review_generate"
  | "scene_description_help"
  | "practice_help"
  | "zone_session_open"
  | "zone_session_end"
  | "zone_writer"
  | "zone_photo_draw"
  | "zone_reply"
  | "scene_description_session_complete"
  | "scene_description_interaction"
  | "guided_learning_start"
  | "guided_learning_turn"
  | "guided_learning_review_generate"
  | "guided_learning_lesson_notes"
  | "guided_learning_lifecycle"
  | "speaking_session_admission"
  | "speaking_external_export"
  | "speaking_external_import"
  | "speaking_session_final"
  | "speaking_session_observation_recovered"
  | "speaking_session_failure"
  | "speaking_session_admission_denied"
  | "speaking_delegated_response_observed"
  | "mastery_plan_create"
  | "mastery_mission_open"
  | "mastery_mission_complete"
  | "mastery_mission_swap"
  | "mastery_missions_add"
  | "learning_plan_policy_decision"
  | "learning_activity_evidence_record"
  | "outside_l2_exposure_logged"
  | "outside_l2_exposure_removed";

export interface WideEvent {
  "event.type": WideEventType;
  "event.id": string;
  "event.timestamp": string;
  main: true;
  sample_rate: number;

  "service.name": string;
  "service.environment": "development" | "production";
  "service.version": string;

  "user.id"?: string;
  "user.proficiency"?: number;
  "user.persona"?: number;
  "user.domains"?: string[];
  "user.target_language"?: string;

  duration_ms?: number;

  success?: boolean;
  error?: boolean;
  "error.message"?: string;
  "error.type"?: string;
  "exception.slug"?: string;
  "exception.type"?: string;

  [key: string]: string | number | boolean | string[] | undefined;
}

export interface WideEventSink {
  send(event: WideEvent): void | Promise<void>;

  flush?(): Promise<void>;
}

export interface WideEventConfig {
  enabled: boolean;
  serviceName: string;
  serviceVersion: string;
  sinks: WideEventSink[];
}
