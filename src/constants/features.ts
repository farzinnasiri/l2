/**
 * Feature Flags
 * Toggle experimental or optional features on/off.
 */
export const FEATURES = {
    /** Text-to-Speech functionality for terms and sentences */
    TTS_ENABLED: false,
    /** Wide event logging - only active in development */
    WIDE_EVENTS_ENABLED: process.env.NODE_ENV === 'development',
} as const;

