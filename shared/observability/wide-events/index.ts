import { WideEventType, WideEventConfig } from './types';
import { WideEventBuilder } from './builder';
import { AsyncEventQueue } from './queue';

export * from './types';
export { WideEventBuilder } from './builder';
export { AsyncEventQueue } from './queue';

let globalConfig: WideEventConfig | null = null;
let asyncQueue: AsyncEventQueue | null = null;

function isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development';
}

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

    const sinks = config?.sinks ?? [];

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

function getConfig(): WideEventConfig {
    if (!globalConfig) {
        initWideEvents();
    }
    return globalConfig!;
}

export function createWideEvent(eventType: WideEventType): WideEventBuilder {
    const config = getConfig();

    if (!config.enabled) {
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

export async function flushWideEvents(): Promise<void> {
    if (asyncQueue) {
        await asyncQueue.flush();
    }
}

class NoOpBuilder extends WideEventBuilder {
    constructor() {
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
