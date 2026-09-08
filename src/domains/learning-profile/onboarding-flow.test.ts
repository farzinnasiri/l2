import { describe, expect, it } from "vitest";
import { onboardingFlowFor } from "./onboarding-flow";

describe("learning-profile setup flow", () => {
  it("includes learner-account setup only for the first learning profile", () => {
    const first = onboardingFlowFor({
      editingSection: null,
      activeSetupStatus: "pending_setup",
      hasCompletedProfile: false,
    });
    const additional = onboardingFlowFor({
      editingSection: null,
      activeSetupStatus: "pending_setup",
      hasCompletedProfile: true,
    });

    expect(first?.kind).toBe("first_language");
    expect(first?.steps).toEqual(expect.arrayContaining(["name", "birthYear", "language", "commitment"]));
    expect(additional?.kind).toBe("additional_language");
    expect(additional?.steps).not.toEqual(expect.arrayContaining(["name", "birthYear", "language"]));
  });

  it("isolates profile editing and leaves completed setup alone", () => {
    expect(onboardingFlowFor({
      editingSection: "desiredLanguageSelf",
      activeSetupStatus: "completed",
      hasCompletedProfile: true,
    })).toEqual({ kind: "profile_edit", steps: ["desiredLanguageSelf"] });
    expect(onboardingFlowFor({
      editingSection: null,
      activeSetupStatus: "completed",
      hasCompletedProfile: true,
    })).toBeNull();
  });
});
