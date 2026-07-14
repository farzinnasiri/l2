/**
 * Feature Flags
 * Toggle experimental or optional features on/off.
 */
export const FEATURES = {
    /** Experimental animated L2 coach identity */
    COACH_FACE_ENABLED: true,
    /** Text-to-Speech functionality for terms and sentences */
    TTS_ENABLED: true,
    /** Import user-provided material into the shared reading experience */
    READING_IMPORT_ENABLED: true,
    /** Bring saved terms or a reading into a general coach conversation */
    CONVERSATION_FOCUS_ENABLED: true,
    /** Wide event logging - only active in development */
    WIDE_EVENTS_ENABLED: process.env.NODE_ENV === 'development',
    /** Clerk owns email verification for email/password signups */
    EMAIL_VERIFICATION_REQUIRED: false,
} as const;
