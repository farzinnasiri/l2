/**
 * Feature Flags
 * Toggle experimental or optional features on/off.
 */
export const FEATURES = {
  /** Standalone Italian life episode, available by direct URL at /life. */
  LIFE_EPISODE_ENABLED: true,
  ITALIAN_EXAMINATIONS_ENABLED: true,
  /** Retired: Catch-up became the "Your day, in Italian" Challenge. */
  CATCH_UP_JOURNEY_ENABLED: false as boolean,
  EXTERNAL_SPEAKING_ENABLED: true,
  /** Optional learner expression preferences for direct conversations with L2 */
  LANGUAGE_ARCHETYPES_ENABLED: true,
  /** Experimental animated L2 coach identity */
  COACH_FACE_ENABLED: true,
  /** Let the floating L2 coach answer with validated page context */
  OMNIPRESENT_COACH_AI_ENABLED: true,
  /** Let L2 occasionally invite the learner into a Home conversation */
  PROACTIVE_HOME_INVITATIONS_ENABLED: true,
  /** Text-to-Speech functionality for terms and sentences */
  TTS_ENABLED: true,
  /** Import user-provided material into the shared reading experience */
  READING_IMPORT_ENABLED: true,
  /** Bring saved terms or a reading into a general coach conversation */
  CONVERSATION_FOCUS_ENABLED: true,
  /** Add L2's adaptive production assistance to supported chat composers */
  ADAPTIVE_PRODUCTION_DOCK_ENABLED: true,
  /** Generate a bounded visual prompt for supported scene-description practice */
  SCENE_DESCRIPTION_ENABLED: true,
  /** Wide event logging - only active in development */
  WIDE_EVENTS_ENABLED: process.env.NODE_ENV === "development",
  /** Clerk owns email verification for email/password signups */
  EMAIL_VERIFICATION_REQUIRED: false,
  /** Let Learner State adapt appointment email tone and pause repeated reminders */
  ADAPTIVE_COACH_EMAILS_ENABLED: true,
  /** Let L2 recommend recurring Coach Schedule changes from attendance patterns */
  COACH_SCHEDULE_REVIEW_ENABLED: true,
  /** Ask once per local day how the learner feels and adapt L2 for that day */
  DAILY_MOOD_CHECK_IN_ENABLED: true,
  /** Pace the shared Everyday 1000 catalog through learner-owned ten-Term steps */
  EVERYDAY_1000_ENABLED: true,
  /** Retired: planning became Make a Challenge with L2. */
  COORDINATED_LEARNING_PLAN_ENABLED: false as boolean,
  /** Retired: real-world commitments became each Challenge's finale. */
  LEARNING_PLAN_FOLLOW_UP_ENABLED: false as boolean,
  /** Pilot the bounded, appointment-only Speak with L2 experience */
  SPEAKING_ENABLED: process.env.NEXT_PUBLIC_SPEAKING_ENABLED === "true",
  /** V3 evolution flags: independently gated rollout switches */
  DAILY_DELIVERY_ENABLED: false,
  CALENDAR_GATED_ACCESS_ENABLED: false,
  CHAT_AGENT_HARNESS_V2_ENABLED: true,
  READING_LAB_NEWS_ENABLED: true,
  PRACTICE_CALLS_ENABLED: true,
  REAL_WORLD_CHALLENGES_ENABLED: true,
} as const;
