import { learningContentLevel } from "@/domains/learning-profile/proficiency";
import { READING_CONFIG } from "@/domains/reading/config";
import type { StoryLength } from "@/domains/reading/story-pipeline";
import type { DailyDeliveryDecision } from "./model";

export function dailyReadingAllocation(proficiencyLevel: number): number {
    return READING_CONFIG.dailyItemsByLevel[learningContentLevel(proficiencyLevel)] ?? READING_CONFIG.dailyItemsByLevel[3];
}

export function decideDailyDelivery(input: {
    onboardingCompleted: boolean;
    hasLearningProfile: boolean;
    proficiencyLevel: number;
    unfinishedCount: number;
}): DailyDeliveryDecision {
    if (!input.onboardingCompleted) return { requestedCount: 0, reason: "onboarding_incomplete" };
    if (!input.hasLearningProfile) return { requestedCount: 0, reason: "profile_incomplete" };

    const availableSlots = Math.max(0, READING_CONFIG.maxUnfinishedItems - input.unfinishedCount);
    if (availableSlots === 0) return { requestedCount: 0, reason: "backlog_full" };

    return {
        requestedCount: Math.min(dailyReadingAllocation(input.proficiencyLevel), availableSlots),
        reason: "ready",
    };
}

export function dailyReadingLength(proficiencyLevel: number, itemIndex: number): StoryLength {
    const mix = READING_CONFIG.deliveryLengthMixByLevel[learningContentLevel(proficiencyLevel)] ?? READING_CONFIG.deliveryLengthMixByLevel[3];
    return mix[itemIndex % mix.length];
}
