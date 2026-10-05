// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCatchUpClock } from "./use-catch-up-clock";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("leaves subscriptions alone when no time boundary is pending", () => {
  const refresh = vi.fn();
  renderHook(() => useCatchUpClock(null, refresh));
  act(() => {
    vi.advanceTimersByTime(30 * 86_400_000);
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(refresh).not.toHaveBeenCalled();
});

it("refreshes once at the current boundary and cancels a boundary that changed", () => {
  const refresh = vi.fn();
  const { rerender } = renderHook(
    ({ boundary }: { boundary: number | null }) => useCatchUpClock(boundary, refresh),
    { initialProps: { boundary: 60_000 as number | null } },
  );
  rerender({ boundary: 120_000 });
  act(() => vi.advanceTimersByTime(60_000));
  expect(refresh).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(60_000));
  expect(refresh).toHaveBeenCalledTimes(1);
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(refresh).toHaveBeenCalledTimes(1);
  rerender({ boundary: 180_000 });
  act(() => vi.advanceTimersByTime(60_000));
  expect(refresh).toHaveBeenCalledTimes(2);
  rerender({ boundary: null });
  act(() => vi.advanceTimersByTime(86_400_000));
  expect(refresh).toHaveBeenCalledTimes(2);
});

it("refreshes a missed boundary when the learner returns to a hidden tab", () => {
  const visibility = vi.spyOn(document, "visibilityState", "get");
  visibility.mockReturnValue("hidden");
  const refresh = vi.fn();
  renderHook(() => useCatchUpClock(60_000, refresh));
  act(() => vi.advanceTimersByTime(120_000));
  expect(refresh).not.toHaveBeenCalled();
  visibility.mockReturnValue("visible");
  act(() => document.dispatchEvent(new Event("visibilitychange")));
  expect(refresh).toHaveBeenCalledTimes(1);
});
