// =============================================================================
// CONTENT DIRECTOR - Pre-LLM Scenario Selection
// =============================================================================
// The Director deterministically selects "what" to generate BEFORE calling the LLM.
// This ensures variety and control over the content type.

import { UserProfile } from "@/types/user";
import {
    MEDIUMS,
    MediumKey,
    SPEECH_ACTS,
    GRIME_MATRIX,
    GrimeConstraints,
    DOMAIN_TO_MEDIUM_MAP,
    PERSONA_SPEECH_ACT_BIAS,
    SpeechActConfig,
} from "@/constants/content-pipeline";

// =============================================================================
// Types
// =============================================================================

export interface ContentScenario {
    medium: MediumKey;
    mediumConfig: typeof MEDIUMS[MediumKey];
    speechAct: SpeechActConfig;
    grimeConstraints: GrimeConstraints;
    topic: string;
    topicDomainId: string; // Original domain ID for reference
}

// =============================================================================
// Helpers
// =============================================================================

/**
 * Seeded random number generator for deterministic variety.
 * Uses a simple hash of date + index for reproducibility.
 */
const seededRandom = (seed: string): number => {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        const char = seed.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit integer
    }
    // Normalize to 0-1 range
    return Math.abs(hash % 1000) / 1000;
};

/**
 * Pick a random item from array using seeded random.
 */
const pickRandom = <T>(arr: T[], seed: string): T => {
    const index = Math.floor(seededRandom(seed) * arr.length);
    return arr[index];
};

/**
 * Fisher-Yates shuffle with seed for reproducibility.
 */
const shuffleWithSeed = <T>(arr: T[], seed: string): T[] => {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(seededRandom(`${seed}-${i}`) * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
};

// =============================================================================
// Core Functions
// =============================================================================

/**
 * Get grime constraints for a proficiency level.
 */
export const getGrimeConstraints = (level: number): GrimeConstraints => {
    const clampedLevel = Math.max(1, Math.min(6, level));
    return GRIME_MATRIX[clampedLevel];
};

/**
 * Select a medium appropriate for the given domain.
 * Falls back to a random medium if domain has no mapping.
 */
export const selectMedium = (domainId: string, seed: string): MediumKey => {
    const preferredMediums = DOMAIN_TO_MEDIUM_MAP[domainId];

    if (preferredMediums && preferredMediums.length > 0) {
        return pickRandom(preferredMediums, seed);
    }

    // Fallback: pick from all mediums
    const allMediums = Object.keys(MEDIUMS) as MediumKey[];
    return pickRandom(allMediums, seed);
};

/**
 * Select a speech act appropriate for the persona.
 * Biases towards persona-appropriate acts but allows variety.
 */
export const selectSpeechAct = (persona: number, seed: string): SpeechActConfig => {
    const biasedActIds = PERSONA_SPEECH_ACT_BIAS[persona] || [];

    // 70% chance to pick from biased acts, 30% chance for any act
    const useBias = seededRandom(seed) < 0.7 && biasedActIds.length > 0;

    if (useBias) {
        const actId = pickRandom(biasedActIds, seed);
        const act = SPEECH_ACTS.find(a => a.id === actId);
        if (act) return act;
    }

    // Fallback: pick from all speech acts
    return pickRandom(SPEECH_ACTS, seed);
};

/**
 * Select a topic from user's domains.
 * Shuffles domains for variety.
 */
export const selectTopic = (
    user: UserProfile,
    itemIndex: number,
    specificTopic?: string
): { topic: string; domainId: string } => {
    if (specificTopic) {
        return { topic: specificTopic, domainId: "custom" };
    }

    if (!user.domains || user.domains.length === 0) {
        return { topic: "general conversation", domainId: "general" };
    }

    // Use date + index for seeding to get different topics each day/item
    const today = new Date().toISOString().split("T")[0];
    const seed = `${today}-${itemIndex}`;
    const shuffled = shuffleWithSeed(user.domains, seed);

    // Pick domain, cycling if needed
    const domainId = shuffled[itemIndex % shuffled.length];

    // Map domain ID to a readable topic label
    const domainLabels: Record<string, string> = {
        food_dining: "food and dining out",
        work_office: "work and office life",
        tech_software: "technology and software",
        social_life: "social life and relationships",
        travel_nav: "travel and getting around",
        news_events: "news and current events",
        psychology: "psychology and human behavior",
        history: "history and traditions",
        philosophy: "philosophy and ideas",
        science: "science and explanations",
    };

    return {
        topic: domainLabels[domainId] || domainId.replace(/_/g, " "),
        domainId,
    };
};

/**
 * Main entry point: Select a complete scenario for content generation.
 * This determines the "what" before the LLM determines the "how."
 */
export const selectScenario = (
    user: UserProfile,
    itemIndex: number = 0,
    specificTopic?: string
): ContentScenario => {
    const today = new Date().toISOString().split("T")[0];
    const baseSeed = `${user.persona}-${today}-${itemIndex}`;

    // 1. Select topic/domain
    const { topic, domainId } = selectTopic(user, itemIndex, specificTopic);

    // 2. Select medium based on domain
    const medium = selectMedium(domainId, `${baseSeed}-medium`);
    const mediumConfig = MEDIUMS[medium];

    // 3. Select speech act based on persona
    const speechAct = selectSpeechAct(user.persona, `${baseSeed}-act`);

    // 4. Get grime constraints based on level
    const grimeConstraints = getGrimeConstraints(user.proficiency);

    return {
        medium,
        mediumConfig,
        speechAct,
        grimeConstraints,
        topic,
        topicDomainId: domainId,
    };
};

/**
 * Generate scenarios for multiple content items.
 * Ensures variety across items.
 */
export const selectMultipleScenarios = (
    user: UserProfile,
    count: number,
    specificTopics?: (string | undefined)[]
): ContentScenario[] => {
    return Array.from({ length: count }, (_, i) =>
        selectScenario(user, i, specificTopics?.[i])
    );
};
