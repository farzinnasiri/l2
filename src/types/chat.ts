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
 * User context passed to AI for personalization
 */
export interface ChatContext {
    displayName: string;
    targetLanguage: string;
    proficiency: number;         // 1-6
    persona: number;             // 1-5
    domains: string[];           // e.g., ['tech_software', 'food_dining']
    missions: number[];          // 1-5
}

/**
 * Mode of chat interaction (for future expansion)
 */
export type ChatMode = 'tutor' | 'roleplay' | 'digest' | 'practice' | 'quick_scenario';

// =============================================================================
// HISTORY STRATEGIES - Interface for future memory/summarization enhancements
// =============================================================================

/**
 * Strategy for preparing conversation history for AI context.
 * Current: Rolling window
 * Future: Could add summarization, semantic search, etc.
 */
export interface HistoryStrategy {
    /**
     * Prepare messages for AI context
     * @param messages All messages in the session
     * @param limit Maximum messages to include
     * @returns Messages ready for AI context
     */
    prepare(messages: ChatMessage[], limit: number): ChatMessage[];
}

/**
 * Simple rolling window strategy - takes the last N messages
 */
export class RollingWindowStrategy implements HistoryStrategy {
    prepare(messages: ChatMessage[], limit: number): ChatMessage[] {
        return messages.slice(-limit);
    }
}
