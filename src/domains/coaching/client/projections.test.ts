import { expect, it } from "vitest";
import { shouldKeepLocalCoachMessages, withStableRenderKeys } from "./projections";

const inFlight = [
  { id: "temp-user-1", clientTurnId: "turn-1" },
  { id: "temp-ai-1", isLoading: true },
];

it("keeps the first-send bubbles while a new session hydrates empty", () => {
  expect(shouldKeepLocalCoachMessages(inFlight, [], true)).toBe(true);
});

it("keeps in-flight bubbles on the same session", () => {
  expect(shouldKeepLocalCoachMessages(inFlight, [{ id: "older" }], false)).toBe(true);
});

it("accepts gathering and card updates when the rolling snapshot is shorter than local history", () => {
  const history = Array.from({ length: 60 }, (_, index) => ({ id: `saved-${index}` }));
  const snapshot = [...history.slice(3),
    { id: "user-1", clientTurnId: "turn-1" },
    { id: "assistant-1" },
    { id: "gathering-1" },
  ];
  expect(shouldKeepLocalCoachMessages([...history, ...inFlight], snapshot, false)).toBe(false);
  expect(shouldKeepLocalCoachMessages(snapshot, snapshot, false)).toBe(false);
});

it("does not keep an empty local thread when opening another session", () => {
  expect(shouldKeepLocalCoachMessages([{ id: "saved" }], [{ id: "other" }], true)).toBe(false);
});

it("does not shrink the same session while a later page is still arriving", () => {
  expect(
    shouldKeepLocalCoachMessages(
      [{ id: "saved-1" }, { id: "saved-2" }],
      [{ id: "saved-1" }],
      false,
    ),
  ).toBe(true);
});

it("keeps an optimistic turn's render identity when the persisted turn arrives", () => {
  const local = [
    { id: "saved-0", role: "ai", renderKey: "saved-0" },
    { id: "temp-user-1", role: "user", clientTurnId: "turn-1", renderKey: "temp-user-1" },
    { id: "temp-ai-1", role: "ai", clientTurnId: "turn-1", renderKey: "temp-ai-1" },
  ];
  const persisted: Array<{ id: string; role: string; clientTurnId?: string; renderKey?: string }> = [
    { id: "saved-0", role: "ai" },
    { id: "user-1", role: "user", clientTurnId: "turn-1" },
    { id: "assistant-1", role: "ai", clientTurnId: "turn-1" },
    { id: "follow-up-1", role: "ai" },
  ];
  expect(withStableRenderKeys(local, persisted).map((message) => message.renderKey)).toEqual([
    "saved-0",
    "temp-user-1",
    "temp-ai-1",
    "follow-up-1",
  ]);
});
