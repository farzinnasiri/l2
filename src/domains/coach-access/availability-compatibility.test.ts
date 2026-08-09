import { describe, expect, it } from "vitest";
import { capabilityDecisionAllowed } from "./model";

describe("Coach availability rollout compatibility", () => {
  it("does not crash when an older backend omits a newly introduced capability", () => {
    const legacyCapabilities = {
      general_conversation: { allowed: true },
    };

    expect(capabilityDecisionAllowed(legacyCapabilities, "scene_description_turn")).toBe(false);
  });

  it("preserves an explicit denial from a current backend", () => {
    const currentCapabilities = {
      scene_description_turn: { allowed: false },
    };

    expect(capabilityDecisionAllowed(currentCapabilities, "scene_description_turn")).toBe(false);
  });

  it("preserves an explicit allowance from a current backend", () => {
    expect(capabilityDecisionAllowed({
      scene_description_turn: { allowed: true },
    }, "scene_description_turn")).toBe(true);
  });
});
