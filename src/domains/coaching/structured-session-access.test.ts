import { describe, expect, it } from "vitest";
import { shouldClearStructuredSessionAfterAccessChange } from "./structured-session-access";

describe("structured session access continuity", () => {
  it("keeps an already-started structured session open when the appointment ends", () => {
    expect(shouldClearStructuredSessionAfterAccessChange({
      hasAvailabilitySnapshot: true,
      fullCoachAccess: false,
      structuredSessionActive: true,
      structuredSessionStarted: true,
    })).toBe(false);
  });

  it("clears structured setup that did not start before access ended", () => {
    expect(shouldClearStructuredSessionAfterAccessChange({
      hasAvailabilitySnapshot: true,
      fullCoachAccess: false,
      structuredSessionActive: true,
      structuredSessionStarted: false,
    })).toBe(true);
  });
});
