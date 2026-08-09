import { describe, expect, it } from "vitest";
import { shouldHydrateCoachSessionMode } from "./session-storage";

describe("shouldHydrateCoachSessionMode", () => {
  it("hydrates a newly selected session once", () => {
    expect(shouldHydrateCoachSessionMode(null, "session-a")).toBe(true);
    expect(shouldHydrateCoachSessionMode("session-a", "session-b")).toBe(true);
  });

  it("does not let a late update rehydrate the mode of the current session", () => {
    expect(shouldHydrateCoachSessionMode("session-a", "session-a")).toBe(false);
  });
});
