import { FEED_CONFIG } from "@/domains/reading/config";
import type { StoryLength } from "@/domains/reading/story-pipeline";
import type { DailyDeliveryDecision } from "./model";

export function dailyReadingAllocation(proficiency: number): number {
    return FEED_CONFIG.dailyItemsByLevel[proficiency] ?? FEED_CONFIG.dailyItemsByLevel[3];
}

export function decideDailyDelivery(input: {
    onboardingCompleted: boolean;
    hasLearningProfile: boolean;
    proficiency: number;
    unfinishedCount: number;
}): DailyDeliveryDecision {
    if (!input.onboardingCompleted) return { requestedCount: 0, reason: "onboarding_incomplete" };
    if (!input.hasLearningProfile) return { requestedCount: 0, reason: "profile_incomplete" };

    const availableSlots = Math.max(0, FEED_CONFIG.maxUnfinishedItems - input.unfinishedCount);
    if (availableSlots === 0) return { requestedCount: 0, reason: "backlog_full" };

    return {
        requestedCount: Math.min(dailyReadingAllocation(input.proficiency), availableSlots),
        reason: "ready",
    };
}

export function dailyReadingLength(proficiency: number, itemIndex: number): StoryLength {
    const mix = FEED_CONFIG.digestLengthMixByLevel[proficiency] ?? FEED_CONFIG.digestLengthMixByLevel[3];
    return mix[itemIndex % mix.length];
}
