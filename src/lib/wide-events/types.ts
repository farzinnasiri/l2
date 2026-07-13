/**
 * Event types for different user flows
 */
export type WideEventType =
    // Content Generation
    | 'content_generation'
    | 'daily_digest_generation'
    // Content Reading
    | 'content_read_start'
    | 'content_read_complete'
    // Practice Sessions
    | 'practice_session_start'
    | 'practice_session_complete'
    // Term Management
    | 'term_add'
    | 'term_update'
    | 'term_delete'
    // AI Calls
    | 'translation_request'
    // Chat
    | 'chat_session_create'
    | 'chat_message_send'
    // Roleplay
    | 'roleplay_scenario_generate'
    | 'roleplay_turn_generate'
    | 'roleplay_coach_turn'
    | 'roleplay_review_generate'
    // Reading Lab
    | 'reading_lab_generate'
    // Guided Learning
    | 'guided_learning_start'
    | 'guided_learning_turn';

/**
 * Base wide event structure following the wide event philosophy.
 * All fields are optional except core identification.
 */
export interface WideEvent {
    // Identification
    'event.type': WideEventType;
    'event.id': string;
    'event.timestamp': string;

    // Service Context
    'service.name': string;
    'service.environment': 'development' | 'production';
    'service.version': string;

    // User Context
    'user.id'?: string;
    'user.proficiency'?: number;
    'user.persona'?: number;
    'user.domains'?: string[];
    'user.target_language'?: string;

    // Timing
    'duration_ms'?: number;

    // Outcome
    'success'?: boolean;
    'error'?: boolean;
    'error.message'?: string;
    'error.type'?: string;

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
    send(event: WideEvent): void;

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
