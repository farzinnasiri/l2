import { describe, expect, it } from "vitest";
import { dailyDigestAllocation, digestEligibility, digestLengthFor } from "@/lib/digest-policy";

describe("daily digest policy", () => {
    it("allocates two beginner pieces and four advanced pieces", () => {
        expect(dailyDigestAllocation(1)).toBe(2);
        expect(dailyDigestAllocation(2)).toBe(2);
        expect(dailyDigestAllocation(5)).toBe(4);
        expect(dailyDigestAllocation(6)).toBe(4);
    });

    it("fills only the remaining backlog capacity", () => {
        expect(digestEligibility({
            onboardingCompleted: true,
            hasLearningProfile: true,
            proficiency: 6,
            unfinishedCount: 3,
        })).toEqual({ requestedCount: 2, reason: "ready" });
    });

    it("blocks incomplete profiles and full backlogs", () => {
        expect(digestEligibility({
            onboardingCompleted: false,
            hasLearningProfile: false,
            proficiency: 1,
            unfinishedCount: 0,
        }).reason).toBe("onboarding_incomplete");
        expect(digestEligibility({
            onboardingCompleted: true,
            hasLearningProfile: true,
            proficiency: 3,
            unfinishedCount: 5,
        })).toEqual({ requestedCount: 0, reason: "backlog_full" });
    });

    it("uses short pieces for beginners and mixed longer pieces for advanced learners", () => {
        expect(digestLengthFor(1, 0)).toBe("short");
        expect(digestLengthFor(6, 0)).toBe("medium");
        expect(digestLengthFor(6, 1)).toBe("long");
    });
});
