// =============================================================================
// CHAT CONFIGURATION - Single Source of Truth
// =============================================================================
// All configurable behavior for the AI chat experience lives here.
// Modify these values to adjust chat generation, context, and behavior.
// NOTE: Persona and proficiency definitions are in onboarding.ts

import { PERSONAS, PROFICIENCY_LEVELS } from './onboarding';

export const CHAT_CONFIG = {
    // =========================================================================
    // AI Model Configuration
    // =========================================================================
    model: "gemini-flash-lite-latest",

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
    maxTurnsPerSession: 20,

    // =========================================================================
    // History Management
    // =========================================================================
    /** 
     * Maximum number of messages to include in AI context (rolling window).
     * This is the total count including both user and assistant messages.
     * Future enhancement: could add summarization for longer conversations.
     */
    maxHistoryMessages: 20,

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

    // =========================================================================
    // Firestore Collection Names
    // =========================================================================
    collections: {
        sessions: "chatSessions",  // users/{uid}/chatSessions/{sessionId}
        messages: "messages",       // Subcollection under session
    },
};

// =============================================================================
// Helper Functions - Look up persona/proficiency by ID
// =============================================================================

export function getPersonaById(id: number) {
    return PERSONAS.find(p => p.id === id) || PERSONAS[0];
}

export function getProficiencyById(id: number) {
    return PROFICIENCY_LEVELS.find(p => p.id === id) || PROFICIENCY_LEVELS[2];
}

export type ChatConfig = typeof CHAT_CONFIG;
