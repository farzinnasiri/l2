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

function defaultErrorSlug(eventType: WideEventType): string {
    return `${eventType.replaceAll('_', '-')}-failed`;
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
            'main': true,
            'sample_rate': 1,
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
            proficiencyLevel?: number;
            coachStyle?: number;
            interestAreas?: string[];
            learningLanguage?: string;
        }
    ): this {
        this.event['user.id'] = userId;
        if (profile) {
            if (profile.proficiencyLevel !== undefined) {
                this.event['user.proficiency'] = profile.proficiencyLevel;
            }
            if (profile.coachStyle !== undefined) {
                this.event['user.persona'] = profile.coachStyle;
            }
            if (profile.interestAreas) {
                this.event['user.domains'] = profile.interestAreas;
            }
            if (profile.learningLanguage) {
                this.event['user.target_language'] = profile.learningLanguage;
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
    failure(error: Error | string, slug?: string): this {
        this.event['success'] = false;
        this.event['error'] = true;
        if (error instanceof Error) {
            this.event['error.message'] = error.message;
            this.event['error.type'] = error.name;
            this.event['exception.type'] = error.name;
        } else {
            this.event['error.message'] = error;
            this.event['exception.type'] = 'Error';
        }
        this.event['exception.slug'] = slug ?? defaultErrorSlug(this.event['event.type']);
        return this;
    }

    /** Finalize without delivering, for runtimes that schedule delivery. */
    build(): WideEvent {
        this.event['duration_ms'] = Math.round(performance.now() - this.startTime);
        return { ...this.event };
    }

    /**
     * Finalize and emit the event to all sinks.
     * Calculates total duration automatically.
     */
    emit(): WideEvent {
        const event = this.build();

        // Send to all sinks (non-blocking)
        for (const sink of this.sinks) {
            try {
                void sink.send(event);
            } catch {
                // Sinks should not throw, but we protect anyway
            }
        }

        return event;
    }

    async emitAsync(): Promise<WideEvent> {
        const event = this.build();
        await Promise.all(this.sinks.map(async (sink) => {
            try {
                await sink.send(event);
            } catch {
                // Observability must not break the product path.
            }
        }));
        return event;
    }

    /**
     * Get the current event without emitting (for inspection).
     */
    peek(): Readonly<WideEvent> {
        return { ...this.event };
    }
}
