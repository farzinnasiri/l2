// =============================================================================
// CONTENT DIRECTOR - Pre-LLM Scenario Selection with Entropy System
// =============================================================================
// The Director deterministically selects "what" to generate BEFORE calling the LLM.
// Implements 6 entropy dimensions: Topic, Angle, Take, Tone, Length, Vocabulary.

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
    ENTROPY_CONFIG,
    ANGLE_DIRECTIVES,
    AngleDirective,
    TONES,
    ToneConfig,
    TAKES,
    TakeConfig,
    PERSONA_TONE_BIAS,
    PERSONA_TAKE_BIAS,
    VOCAB_SEEDS_PER_MEDIUM,
    NUMBER_CONTEXTS,
    NumberContextConfig,
    TOPIC_NUMBER_AFFINITY,
} from "@/constants/content-pipeline";
import { ADJACENT_TOPICS } from "@/constants/adjacent-topics";

// =============================================================================
// Types
// =============================================================================

export interface ContentScenario {
    // Core scenario
    medium: MediumKey;
    mediumConfig: typeof MEDIUMS[MediumKey];
    speechAct: SpeechActConfig;
    grimeConstraints: GrimeConstraints;
    topic: string;
    topicDomainId: string;

    // Entropy fields
    isExploration: boolean;       // Was this an adjacent topic?
    angleDirective: AngleDirective;
    take: TakeConfig;
    tone: ToneConfig;
    targetWordCount: number;      // Jittered word count
    vocabSeedCount: number;       // How many vocab seeds to inject
    numberContext: NumberContextConfig | null; // Number injection context (or null if skipped)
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
        hash = hash & hash;
    }
    return Math.abs(hash % 1000) / 1000;
};

/**
 * Pick a random item from array using seeded random.
 */
const pickRandom = <T>(arr: T[], seed: string): T => {
    if (arr.length === 0) throw new Error("Cannot pick from empty array");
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
// Core Selection Functions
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
 * Select a speech act with persona bias.
 */
export const selectSpeechAct = (persona: number, seed: string): SpeechActConfig => {
    const biasedActIds = PERSONA_SPEECH_ACT_BIAS[persona] || [];
    const useBias = seededRandom(seed) < 0.7 && biasedActIds.length > 0;

    if (useBias) {
        const actId = pickRandom(biasedActIds, seed);
        const act = SPEECH_ACTS.find(a => a.id === actId);
        if (act) return act;
    }

    return pickRandom(SPEECH_ACTS, seed);
};

// =============================================================================
// Entropy Selection Functions
// =============================================================================

/**
 * Select topic with exploration chance.
 * ~20% chance to pick an adjacent topic for discovery.
 */
export const selectTopicWithExploration = (
    user: UserProfile,
    itemIndex: number,
    seed: string,
    specificTopic?: string
): { topic: string; domainId: string; isExploration: boolean } => {
    if (specificTopic) {
        return { topic: specificTopic, domainId: "custom", isExploration: false };
    }

    if (!user.domains || user.domains.length === 0) {
        return { topic: "general conversation", domainId: "general", isExploration: false };
    }

    const today = new Date().toISOString().split("T")[0];
    const topicSeed = `${today}-${itemIndex}`;

    // Roll for exploration
    const explorationRoll = seededRandom(`${seed}-exploration`);
    const isExploration = explorationRoll < ENTROPY_CONFIG.explorationRate;

    // Shuffle and pick a source domain
    const shuffled = shuffleWithSeed(user.domains, topicSeed);
    const sourceDomainId = shuffled[itemIndex % shuffled.length];

    if (isExploration) {
        // Pick an adjacent topic
        const adjacentList = ADJACENT_TOPICS[sourceDomainId] || [];
        if (adjacentList.length > 0) {
            const adjacentTopic = pickRandom(adjacentList, `${seed}-adjacent`);
            return {
                topic: adjacentTopic,
                domainId: sourceDomainId, // Keep source domain for medium selection
                isExploration: true,
            };
        }
    }

    // Exploitation: use domain's standard topic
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
        topic: domainLabels[sourceDomainId] || sourceDomainId.replace(/_/g, " "),
        domainId: sourceDomainId,
        isExploration: false,
    };
};

/**
 * Select an angle directive (how to approach the topic).
 */
export const selectAngle = (seed: string): AngleDirective => {
    return pickRandom(ANGLE_DIRECTIVES, seed);
};

/**
 * Select a tone with persona bias.
 */
export const selectTone = (persona: number, seed: string): ToneConfig => {
    const biasedToneIds = PERSONA_TONE_BIAS[persona] || [];
    const useWildcard = seededRandom(seed) < ENTROPY_CONFIG.wildcardToneRate || biasedToneIds.length === 0;

    if (!useWildcard) {
        const toneId = pickRandom(biasedToneIds, seed);
        const tone = TONES.find(t => t.id === toneId);
        if (tone) return tone;
    }

    return pickRandom(TONES, seed);
};

/**
 * Select a take (stance) with persona bias.
 */
export const selectTake = (persona: number, seed: string): TakeConfig => {
    const biasedTakeIds = PERSONA_TAKE_BIAS[persona] || [];
    const useWildcard = seededRandom(seed) < ENTROPY_CONFIG.wildcardTakeRate || biasedTakeIds.length === 0;

    if (!useWildcard) {
        const takeId = pickRandom(biasedTakeIds, seed);
        const take = TAKES.find(t => t.id === takeId);
        if (take) return take;
    }

    return pickRandom(TAKES, seed);
};

/**
 * Get jittered word count based on medium's base and variance config.
 */
export const getJitteredWordCount = (baseLength: number, seed: string): number => {
    const variance = ENTROPY_CONFIG.lengthVariance;
    // Multiplier between (1 - variance) and (1 + variance)
    const multiplier = 1 + (seededRandom(seed) * 2 - 1) * variance;
    return Math.round(baseLength * multiplier);
};

/**
 * Select a number context for injection based on topic affinity.
 * Returns null if roll fails or no compatible context exists.
 */
export const selectNumberContext = (domainId: string, seed: string): NumberContextConfig | null => {
    // Roll against injection rate
    const roll = seededRandom(`${seed}-number-roll`);
    if (roll >= ENTROPY_CONFIG.numberInjectionRate) {
        return null; // Skip number injection
    }

    // Get compatible number contexts for this domain
    const compatibleIds = TOPIC_NUMBER_AFFINITY[domainId] || [];
    if (compatibleIds.length === 0) {
        return null; // No compatible contexts
    }

    // Pick a random compatible context
    const contextId = pickRandom(compatibleIds, `${seed}-number-context`);
    return NUMBER_CONTEXTS.find(c => c.id === contextId) || null;
};

// =============================================================================
// Main Entry Point
// =============================================================================

/**
 * Select a complete scenario for content generation.
 * Implements all 6 entropy dimensions.
 */
export const selectScenario = (
    user: UserProfile,
    itemIndex: number = 0,
    specificTopic?: string
): ContentScenario => {
    const today = new Date().toISOString().split("T")[0];
    const baseSeed = `${user.persona}-${today}-${itemIndex}`;

    // 1. Topic with exploration
    const { topic, domainId, isExploration } = selectTopicWithExploration(
        user,
        itemIndex,
        baseSeed,
        specificTopic
    );

    // 2. Medium based on domain
    const medium = selectMedium(domainId, `${baseSeed}-medium`);
    const mediumConfig = MEDIUMS[medium];

    // 3. Speech act based on persona
    const speechAct = selectSpeechAct(user.persona, `${baseSeed}-act`);

    // 4. Grime constraints based on level
    const grimeConstraints = getGrimeConstraints(user.proficiency);

    // 5. Angle directive (how to approach)
    const angleDirective = selectAngle(`${baseSeed}-angle`);

    // 6. Tone (emotional coloring)
    const tone = selectTone(user.persona, `${baseSeed}-tone`);

    // 7. Take (stance)
    const take = selectTake(user.persona, `${baseSeed}-take`);

    // 8. Jittered word count
    const targetWordCount = getJitteredWordCount(mediumConfig.maxWords, `${baseSeed}-length`);

    // 9. Vocab seed count based on medium
    const vocabSeedCount = VOCAB_SEEDS_PER_MEDIUM[medium] || 2;

    // 10. Number context (7th entropy dimension)
    const numberContext = selectNumberContext(domainId, `${baseSeed}-number`);

    return {
        medium,
        mediumConfig,
        speechAct,
        grimeConstraints,
        topic,
        topicDomainId: domainId,
        isExploration,
        angleDirective,
        take,
        tone,
        targetWordCount,
        vocabSeedCount,
        numberContext,
    };
};

/**
 * Generate scenarios for multiple content items.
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
