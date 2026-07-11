import { FEED_CONFIG } from "@/constants/feed";
import type { StoryLength } from "@/constants/story-pipeline";

export type DigestEligibility = {
    requestedCount: number;
    reason: "ready" | "onboarding_incomplete" | "profile_incomplete" | "backlog_full";
};

export function dailyDigestAllocation(proficiency: number): number {
    return FEED_CONFIG.dailyItemsByLevel[proficiency] ?? FEED_CONFIG.dailyItemsByLevel[3];
}

export function digestEligibility(input: {
    onboardingCompleted: boolean;
    hasLearningProfile: boolean;
    proficiency: number;
    unfinishedCount: number;
}): DigestEligibility {
    if (!input.onboardingCompleted) return { requestedCount: 0, reason: "onboarding_incomplete" };
    if (!input.hasLearningProfile) return { requestedCount: 0, reason: "profile_incomplete" };

    const availableSlots = Math.max(0, FEED_CONFIG.maxUnfinishedItems - input.unfinishedCount);
    if (availableSlots === 0) return { requestedCount: 0, reason: "backlog_full" };

    return {
        requestedCount: Math.min(dailyDigestAllocation(input.proficiency), availableSlots),
        reason: "ready",
    };
}

export function digestLengthFor(proficiency: number, itemIndex: number): StoryLength {
    const mix = FEED_CONFIG.digestLengthMixByLevel[proficiency] ?? FEED_CONFIG.digestLengthMixByLevel[3];
    return mix[itemIndex % mix.length];
}
