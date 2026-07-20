// =============================================================================
// COACHING CONFIGURATION - Single Source of Truth
// =============================================================================
// All configurable behavior for the general coaching conversation lives here.
// Modify these values to adjust generation, context, and behavior.
// NOTE: Persona and proficiency definitions are in onboarding.ts

import { COACH_STYLES, PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";

export const COACHING_CONFIG = {
    // =========================================================================
    // Debug Mode
    // =========================================================================
    /** When true, logs the full system prompt to console on each turn */
    debugMode: process.env.NODE_ENV === 'development',

    // =========================================================================
    // Session Limits
    // =========================================================================
    /** 
     * Maximum number of user turns per session before requiring a new session.
     * This is the single source of truth for the turn limit.
     */
    maxTurnsPerSession: 30,

    // =========================================================================
    // Language Rules
    // =========================================================================
    languageRules: {
        /** If user writes in L1 (English), AI replies in L2 but may include brief L1 explanation */
        l1InputBehavior: "reply in target language, add brief English clarification if helpful",
        /** If user writes in L2, AI replies in L2 with natural conversation */
        l2InputBehavior: "reply naturally in target language, avoid switching to English",
        /** Keep responses conversational and short */
        responseStyle: "Keep responses short and interactive, avoiding monologues. End with a question or prompt when natural.",
    },

    // =========================================================================
    // Response Constraints
    // =========================================================================
    /** Maximum response length in tokens (approximate) */
    maxResponseTokens: 500,

    /** Target response length for normal conversation */
    targetResponseWords: 50,

};

// =============================================================================
// Helper Functions - Look up persona/proficiency by ID
// =============================================================================

export function getPersonaById(id: number) {
    return COACH_STYLES.find(p => p.id === id) || COACH_STYLES[0];
}

export function getProficiencyById(id: number) {
    return PROFICIENCY_LEVELS.find(p => p.id === id) || PROFICIENCY_LEVELS[2];
}

export type CoachingConfig = typeof COACHING_CONFIG;
