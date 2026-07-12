/**
 * Feature Flags
 * Toggle experimental or optional features on/off.
 */
export const FEATURES = {
    /** Text-to-Speech functionality for terms and sentences */
    TTS_ENABLED: true,
    /** Import user-provided material into the shared reading experience */
    READING_IMPORT_ENABLED: true,
    /** Wide event logging - only active in development */
    WIDE_EVENTS_ENABLED: process.env.NODE_ENV === 'development',
    /** Clerk owns email verification for email/password signups */
    EMAIL_VERIFICATION_REQUIRED: false,
} as const;
