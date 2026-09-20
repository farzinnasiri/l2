import { expect, it } from "vitest";
import { shouldKeepLocalCoachMessages } from "./projections";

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
