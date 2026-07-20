// =============================================================================
// Async Event Queue - Non-blocking event processing
// =============================================================================

import { WideEvent, WideEventSink } from './types';

/**
 * AsyncEventQueue - Queues events for async processing.
 * 
 * Events are batched and flushed:
 * - When batch size is reached
 * - When flush() is called
 * - On idle (via setTimeout)
 * 
 * This ensures event emission doesn't block the main code path.
 */
export class AsyncEventQueue implements WideEventSink {
    private queue: WideEvent[] = [];
    private sinks: WideEventSink[];
    private batchSize: number;
    private flushTimeout: ReturnType<typeof setTimeout> | null = null;
    private idleDelayMs: number;

    constructor(
        sinks: WideEventSink[],
        options?: {
            batchSize?: number;
            idleDelayMs?: number;
        }
    ) {
        this.sinks = sinks;
        this.batchSize = options?.batchSize ?? 10;
        this.idleDelayMs = options?.idleDelayMs ?? 100;
    }

    /**
     * Queue an event for async processing.
     * Non-blocking - returns immediately.
     */
    send(event: WideEvent): void {
        this.queue.push(event);

        // Flush if batch size reached
        if (this.queue.length >= this.batchSize) {
            this.flush();
            return;
        }

        // Schedule idle flush
        this.scheduleFlush();
    }

    /**
     * Flush all queued events to sinks.
     */
    async flush(): Promise<void> {
        // Clear scheduled flush
        if (this.flushTimeout) {
            clearTimeout(this.flushTimeout);
            this.flushTimeout = null;
        }

        // Nothing to flush
        if (this.queue.length === 0) return;

        // Take current batch
        const batch = this.queue.splice(0, this.queue.length);

        // Send to all sinks
        for (const event of batch) {
            for (const sink of this.sinks) {
                try {
                    sink.send(event);
                } catch {
                    // Sinks should not throw, but we protect anyway
                }
            }
        }

        // Flush downstream sinks if they support it
        await Promise.all(
            this.sinks.map(sink => sink.flush?.())
        );
    }

    /**
     * Get the current queue size (for testing/monitoring).
     */
    get size(): number {
        return this.queue.length;
    }

    private scheduleFlush(): void {
        if (this.flushTimeout) return;

        this.flushTimeout = setTimeout(() => {
            this.flushTimeout = null;
            this.flush();
        }, this.idleDelayMs);
    }
}
