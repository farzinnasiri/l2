import { afterEach, beforeEach, vi } from "vitest";

export const TEST_NOW = Date.parse("2026-07-11T12:00:00.000Z");
export const TEST_LOCAL_DATE = "2026-07-11";

export function installDeterministicTestClock(now = TEST_NOW) {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });
}
