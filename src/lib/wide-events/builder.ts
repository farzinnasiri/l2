// =============================================================================
// Wide Event Builder - Progressive Enrichment Pattern
// =============================================================================

import { WideEvent, WideEventType, WideEventSink } from './types';

/**
 * Generates a simple unique ID for events.
 */
function generateEventId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * WideEventBuilder - Build events progressively as context becomes available.
 * 
 * Usage:
 * ```
 * const event = createWideEvent('content_generation')
 *   .setUser(uid, profile)
 *   .set('content.items_requested', 3)
 *   .setTiming('director', 45)
 *   .emit();
 * ```
 */
export class WideEventBuilder {
    private event: WideEvent;
    private startTime: number;
    private timings: Map<string, number> = new Map();
    private sinks: WideEventSink[];

    constructor(
        eventType: WideEventType,
        serviceName: string,
        serviceVersion: string,
        environment: 'development' | 'production',
        sinks: WideEventSink[]
    ) {
        this.startTime = performance.now();
        this.sinks = sinks;

        this.event = {
            'event.type': eventType,
            'event.id': generateEventId(),
            'event.timestamp': new Date().toISOString(),
            'service.name': serviceName,
            'service.environment': environment,
            'service.version': serviceVersion,
        };
    }

    /**
     * Set user context from user ID and optional profile.
     */
    setUser(
        userId: string,
        profile?: {
            proficiency?: number;
            persona?: number;
            domains?: string[];
            targetLanguage?: string;
        }
    ): this {
        this.event['user.id'] = userId;
        if (profile) {
            if (profile.proficiency !== undefined) {
                this.event['user.proficiency'] = profile.proficiency;
            }
            if (profile.persona !== undefined) {
                this.event['user.persona'] = profile.persona;
            }
            if (profile.domains) {
                this.event['user.domains'] = profile.domains;
            }
            if (profile.targetLanguage) {
                this.event['user.target_language'] = profile.targetLanguage;
            }
        }
        return this;
    }

    /**
     * Set any arbitrary field on the event.
     */
    set(key: string, value: string | number | boolean | string[]): this {
        this.event[key] = value;
        return this;
    }

    /**
     * Record a timing phase duration.
     * Call startTiming() at start, then endTiming() at end.
     */
    startTiming(phase: string): this {
        this.timings.set(phase, performance.now());
        return this;
    }

    /**
     * End a timing phase and record duration.
     */
    endTiming(phase: string): this {
        const start = this.timings.get(phase);
        if (start !== undefined) {
            const duration = Math.round(performance.now() - start);
            this.event[`timing.${phase}_ms`] = duration;
            this.timings.delete(phase);
        }
        return this;
    }

    /**
     * Directly set a timing value (for already-measured durations).
     */
    setTiming(phase: string, durationMs: number): this {
        this.event[`timing.${phase}_ms`] = Math.round(durationMs);
        return this;
    }

    /**
     * Mark the event as successful.
     */
    success(): this {
        this.event['success'] = true;
        this.event['error'] = false;
        return this;
    }

    /**
     * Mark the event as failed with error details.
     */
    failure(error: Error | string): this {
        this.event['success'] = false;
        this.event['error'] = true;
        if (error instanceof Error) {
            this.event['error.message'] = error.message;
            this.event['error.type'] = error.name;
        } else {
            this.event['error.message'] = error;
        }
        return this;
    }

    /**
     * Finalize and emit the event to all sinks.
     * Calculates total duration automatically.
     */
    emit(): WideEvent {
        // Calculate total duration
        this.event['duration_ms'] = Math.round(performance.now() - this.startTime);

        // Send to all sinks (non-blocking)
        for (const sink of this.sinks) {
            try {
                sink.send(this.event);
            } catch {
                // Sinks should not throw, but we protect anyway
            }
        }

        return this.event;
    }

    /**
     * Get the current event without emitting (for inspection).
     */
    peek(): Readonly<WideEvent> {
        return { ...this.event };
    }
}
