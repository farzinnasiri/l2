// =============================================================================
// CHAT TYPES - Type definitions for AI chat experience
// =============================================================================

/**
 * A single message in a chat session
 */
export interface ChatMessage {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    createdAt: Date;
    expression?: import("@/types/l2-expression").L2Expression;
}

/**
 * A chat session containing messages and metadata
 */
export interface ChatSession {
    id: string;
    userId: string;
    /** Number of completed user turns in this session */
    turnCount: number;
    createdAt: Date;
    updatedAt: Date;
}

/**
 * Mode of chat interaction (for future expansion)
 */
export type ChatMode = 'tutor' | 'roleplay' | 'digest' | 'practice' | 'quick_scenario';
