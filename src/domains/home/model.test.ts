import { describe, expect, it } from "vitest";
import { HOME_GREETING_COPY } from "@/domains/learning-profile/adaptive-copy/home";
import { selectHomeGreeting, type HomeGreetingInput } from "./model";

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
  it("always returns a copyId present in the registry", () => {
    for (let hour = 0; hour < 24; hour += 3) {
      const selection = selectHomeGreeting(baseInput({ localHour: hour, localDateKey: `2026-08-0${hour % 7 || 1}` }));
      expect(HOME_GREETING_COPY[selection.copyId]).toBeDefined();
    }
  });

  it("is deterministic for identical input", () => {
    const input = baseInput({ firstName: "Farzin", localHour: 22 });
    const first = selectHomeGreeting(input);
    const second = selectHomeGreeting(input);
    expect(second).toEqual(first);
  });

  it("only picks a *Named variant when a first name is available", () => {
    const dateKeys = Array.from({ length: 60 }, (_, index) => `2026-0${(index % 9) + 1}-${(index % 28) + 1}`);
    for (const localDateKey of dateKeys) {
      const withName = selectHomeGreeting(baseInput({ firstName: "Farzin", localDateKey }));
      const withoutName = selectHomeGreeting(baseInput({ firstName: null, localDateKey }));
      expect(withoutName.copyId.endsWith("Named")).toBe(false);
      if (withName.copyId.endsWith("Named")) expect(withName.name).toBe("Farzin");
    }
  });

  it("passes the learning language through for localized {lang} slots", () => {
    const selection = selectHomeGreeting(baseInput({ localHour: 9, language: "de" }));
    expect(selection.language).toBe("de");
  });
});
