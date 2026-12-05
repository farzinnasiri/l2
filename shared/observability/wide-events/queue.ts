import { WideEvent, WideEventSink } from './types';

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

    send(event: WideEvent): void {
        this.queue.push(event);

        if (this.queue.length >= this.batchSize) {
            this.flush();
            return;
        }

        this.scheduleFlush();
    }

    async flush(): Promise<void> {
        if (this.flushTimeout) {
            clearTimeout(this.flushTimeout);
            this.flushTimeout = null;
        }

        if (this.queue.length === 0) return;

        const batch = this.queue.splice(0, this.queue.length);

        for (const event of batch) {
            for (const sink of this.sinks) {
                try {
                    sink.send(event);
                } catch {}
            }
        }

        await Promise.all(
            this.sinks.map(sink => sink.flush?.())
        );
    }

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
