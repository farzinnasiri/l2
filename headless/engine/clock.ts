import FakeTimers from "@sinonjs/fake-timers";

const realSetTimeout = globalThis.setTimeout;

export const breathe = () => new Promise<void>((resolve) => setImmediate(resolve));
export const realPause = (ms: number) => new Promise<void>((resolve) => { realSetTimeout(resolve, ms); });

/** Freezes time at `start`. It only moves through `advance`, which lets the app settle after every timer that fires. */
export function holdClock(start: number) {
  const clock = FakeTimers.install({ now: start, shouldClearNativeTimers: true, toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  return {
    now: () => clock.now,
    release: () => clock.uninstall(),
    async advance(ms: number, settle: () => Promise<void>) {
      let arrived = false;
      clock.setTimeout(() => { arrived = true; }, ms);
      while (!arrived) {
        clock.next();
        await settle();
      }
    },
  };
}

export type HeldClock = ReturnType<typeof holdClock>;

const UNITS = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000 } as const;

export function duration(said: string) {
  const parts = /^(\d+(?:\.\d+)?)(ms|s|m|h)$/.exec(said.trim());
  if (!parts) throw new Error(`"${said}" is not a wait. Try 300ms, 9s, 7m or 2h.`);
  return Number(parts[1]) * UNITS[parts[2] as keyof typeof UNITS];
}
