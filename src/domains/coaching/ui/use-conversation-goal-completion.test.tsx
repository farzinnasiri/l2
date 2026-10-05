// @vitest-environment jsdom
import { act, renderHook, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useConversationGoalCompletion } from "./use-conversation-goal-completion";
import type { ConversationGoal } from "../conversation-goal";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const goal = (
  id: string,
  status: ConversationGoal["status"],
): ConversationGoal => ({
  id,
  status,
  label: "Catch-up",
  completionMessage: "Today counts",
});

it("announces a saved goal once, then clears the confirmation without closing the conversation", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    ({ value }) => useConversationGoalCompletion(value),
    { initialProps: { value: goal("one", "active") } },
  );
  expect(result.current).toBeNull();
  rerender({ value: goal("one", "completed") });
  expect(result.current?.id).toBe("one");
  act(() => vi.advanceTimersByTime(6000));
  rerender({ value: goal("one", "completed") });
  expect(result.current).toBeNull();
});

it("does not celebrate loaded history or a switch to a different completed goal", () => {
  const { result, rerender } = renderHook(
    ({ value }) => useConversationGoalCompletion(value),
    { initialProps: { value: goal("one", "completed") } },
  );
  expect(result.current).toBeNull();
  rerender({ value: goal("two", "active") });
  rerender({ value: goal("three", "completed") });
  expect(result.current).toBeNull();
});
