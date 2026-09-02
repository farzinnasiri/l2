import { describe, expect, it } from "vitest";
import { shouldClearStructuredSessionAfterAccessChange } from "./structured-session-access";

describe("structured session access continuity", () => {
  it("keeps started work and clears setup that never began", () => {
    expect(shouldClearStructuredSessionAfterAccessChange({
      hasAvailabilitySnapshot: true,
      fullCoachAccess: false,
      structuredSessionActive: true,
      structuredSessionStarted: true,
    })).toBe(false);
    expect(shouldClearStructuredSessionAfterAccessChange({
      hasAvailabilitySnapshot: true,
      fullCoachAccess: false,
      structuredSessionActive: true,
      structuredSessionStarted: false,
    })).toBe(true);
  });
});
