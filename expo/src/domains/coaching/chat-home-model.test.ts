import { describe, expect, it } from "vitest";
import { selectHomeGreeting, type HomeGreetingInput } from "./chat-home-model";

function baseInput(overrides: Partial<HomeGreetingInput> = {}): HomeGreetingInput {
  return {
    firstName: null,
    language: "it",
    battery: 50,
    todayActivity: { reviewedTerms: 0, capturedTerms: 0, completedPieces: 0 },
    daysSinceActivity: null,
    localDateKey: "2026-08-07",
    localHour: 9,
    localDay: 4,
    ...overrides,
  };
}

describe("selectHomeGreeting", () => {
  it("is deterministic and never selects named copy without a name", () => {
    const input = baseInput({ firstName: "Farzin", localHour: 22 });
    expect(selectHomeGreeting(input)).toEqual(selectHomeGreeting(input));

    for (let index = 0; index < 60; index += 1) {
      const localDateKey = `2026-0${(index % 9) + 1}-${(index % 28) + 1}`;
      expect(selectHomeGreeting(baseInput({ localDateKey })).copyId.endsWith("Named")).toBe(false);
    }
  });
});
