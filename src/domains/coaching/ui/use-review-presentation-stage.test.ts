// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReviewPresentationStage } from "./use-review-presentation-stage";

describe("useReviewPresentationStage", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("holds the final reply before settling and revealing the review", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ status }) => useReviewPresentationStage("scene-1", status),
      { initialProps: { status: "ready" } },
    );

    expect(result.current).toBe("hidden");
    rerender({ status: "completed" });
    expect(result.current).toBe("hidden");

    act(() => vi.advanceTimersByTime(1_599));
    expect(result.current).toBe("hidden");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("settling");
    act(() => vi.advanceTimersByTime(2_600));
    expect(result.current).toBe("ready");
  });

  it("shows an already-completed resumed session immediately", () => {
    const { result } = renderHook(() => useReviewPresentationStage("scene-1", "completed"));
    expect(result.current).toBe("ready");
  });
});
