// =============================================================================
// Wide Events - Main Entry Point
// =============================================================================

import { WideEventType, WideEventConfig } from './types';
import { WideEventBuilder } from './builder';
import { ConsoleSink } from './sinks/console-sink';
import { AsyncEventQueue } from './queue';

// Export all types
export * from './types';
export { WideEventBuilder } from './builder';
export { ConsoleSink } from './sinks/console-sink';
export { AsyncEventQueue } from './queue';

// =============================================================================
// Global Configuration
// =============================================================================

let globalConfig: WideEventConfig | null = null;
let asyncQueue: AsyncEventQueue | null = null;

/**
 * Check if we're in development mode.
 */
function isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
}

/**
 * Initialize the wide event system.
 * Called automatically on first use if not explicitly initialized.
 */
export function initWideEvents(config?: Partial<WideEventConfig>): void {
    const enabled = config?.enabled ?? process.env.WIDE_EVENTS_ENABLED !== 'false';

    if (!enabled) {
        globalConfig = {
            enabled: false,
            serviceName: 'l2',
            serviceVersion: '0.1.0',
            sinks: [],
        };
        return;
    }

    // Default sinks: console in development
    const sinks = config?.sinks ?? [new ConsoleSink()];

    // Serverless production requests may end before an async queue flushes.
    // Console events are emitted synchronously there and collected by the host.
    asyncQueue = isDevelopment() ? new AsyncEventQueue(sinks, {
        batchSize: 5,
        idleDelayMs: 50,
    }) : null;

    globalConfig = {
        enabled: true,
        serviceName: config?.serviceName ?? 'l2',
        serviceVersion: config?.serviceVersion ?? '0.1.0',
        sinks: asyncQueue ? [asyncQueue] : sinks,
    };
}

/**
 * Get the current configuration, initializing if needed.
 */
function getConfig(): WideEventConfig {
    if (!globalConfig) {
        initWideEvents();
    }
    return globalConfig!;
}

// =============================================================================
// Factory Functions
// =============================================================================

/**
 * Create a new wide event builder.
 * Returns a builder that can be progressively enriched.
 * 
 * If wide events are disabled, returns a no-op builder that does nothing.
 * 
 * @example
 * ```typescript
 * const event = createWideEvent('content_generation')
 *   .setUser(uid, { proficiencyLevel: 4, coachStyle: 2 })
 *   .set('content.items_requested', 3)
 *   .startTiming('generation')
 *   // ... do work ...
 *   .endTiming('generation')
 *   .success()
 *   .emit();
 * ```
 */
export function createWideEvent(eventType: WideEventType): WideEventBuilder {
    const config = getConfig();

    if (!config.enabled) {
        // Return a no-op builder that does nothing
        return new NoOpBuilder();
    }

    return new WideEventBuilder(
        eventType,
        config.serviceName,
        config.serviceVersion,
        isDevelopment() ? 'development' : 'production',
        config.sinks
    );
}

/**
 * Flush any pending events.
 * Call this before app shutdown to ensure all events are sent.
 */
export async function flushWideEvents(): Promise<void> {
    if (asyncQueue) {
        await asyncQueue.flush();
    }
}

// =============================================================================
// No-Op Builder (for when events are disabled)
// =============================================================================

/**
 * A builder that does nothing - used when wide events are disabled.
 * All methods return `this` for chaining but perform no operations.
 */
class NoOpBuilder extends WideEventBuilder {
    constructor() {
        // Pass empty values - they won't be used
        super('content_generation', '', '', 'production', []);
    }

    setUser(): this { return this; }
    set(): this { return this; }
    startTiming(): this { return this; }
    endTiming(): this { return this; }
    setTiming(): this { return this; }
    success(): this { return this; }
    failure(): this { return this; }
    build() { return {} as never; }
    emit() { return {} as never; }
    async emitAsync() { return {} as never; }
    peek() { return {} as never; }
}
