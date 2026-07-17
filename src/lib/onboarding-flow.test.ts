import { describe, expect, it } from "vitest";
import {
    ADDITIONAL_LANGUAGE_FLOW,
    FIRST_LANGUAGE_FLOW,
    onboardingFlowFor,
} from "./onboarding-flow";

describe("onboardingFlowFor", () => {
    it("uses the full account and language setup for a learner's first language", () => {
        expect(onboardingFlowFor({
            editingSection: null,
            activeSetupStatus: "pending_setup",
            hasCompletedProfile: false,
        })).toBe(FIRST_LANGUAGE_FLOW);
        expect(FIRST_LANGUAGE_FLOW.steps.at(-1)).toBe("commitment");
    });

    it("only asks language-specific questions when adding another language", () => {
        const flow = onboardingFlowFor({
            editingSection: null,
            activeSetupStatus: "pending_setup",
            hasCompletedProfile: true,
        });

        expect(flow).toBe(ADDITIONAL_LANGUAGE_FLOW);
        expect(flow?.steps).toEqual([
            "proficiency",
            "domains",
            "interests",
            "persona",
            "goals",
            "life",
            "coachHours",
            "voice",
            "summary",
            "commitment",
        ]);
        expect(flow?.steps).not.toContain("name");
        expect(flow?.steps).not.toContain("birthYear");
        expect(flow?.steps).not.toContain("language");
        expect(flow?.steps).not.toContain("appearance");
    });

    it("reduces profile editing to the requested section", () => {
        expect(onboardingFlowFor({
            editingSection: "goals",
            activeSetupStatus: "completed",
            hasCompletedProfile: true,
        })).toEqual({ kind: "profile_edit", steps: ["goals"] });
    });

    it("does not restart onboarding for an already completed active profile", () => {
        expect(onboardingFlowFor({
            editingSection: null,
            activeSetupStatus: "completed",
            hasCompletedProfile: true,
        })).toBeNull();
    });
});
