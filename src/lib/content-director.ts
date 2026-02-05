// =============================================================================
// CONTENT DIRECTOR - Pre-LLM Scenario Selection with Entropy System
// =============================================================================
// The Director deterministically selects "what" to generate BEFORE calling the LLM.
// Implements 6 entropy dimensions: Topic, Angle, Take, Tone, Length, Vocabulary.

import { UserProfile } from "@/types/user";
import {
    MEDIUMS,
    MediumKey,
    MediumFormat,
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
    NARRATOR_MODES,
    NarratorModeConfig,
    CONTENT_FORMS,
    ContentFormConfig,
} from "@/constants/content-pipeline";
import { ADJACENT_TOPICS } from "@/constants/adjacent-topics";
import { FEED_CONFIG, LengthTierId, LengthTierConfig } from "@/constants/feed";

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
    lengthTier: LengthTierId;
    lengthConfig: LengthTierConfig;
    paragraphTarget: number;
    narratorMode: NarratorModeConfig;
    contentForm: ContentFormConfig;

    // Entropy fields
    isExploration: boolean;       // Was this an adjacent topic?
    angleDirective: AngleDirective;
    take: TakeConfig;
    tone: ToneConfig;
    targetWordCount: number;      // Jittered word count
    vocabSeedCount: number;       // How many vocab seeds to inject
    numberContext: NumberContextConfig | null; // Number injection context (or null if skipped)
}

export interface TopicOverride {
    topic: string;
    domainId?: string;
    isExploration?: boolean;
}

export interface MediumSelectionOptions {
    preferredFormats?: MediumFormat[];
    minWords?: number;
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

/**
 * Pick a deterministic item from a seeded shuffle using an index.
 * This provides variety without shared state (parallel-safe).
 */
const pickFromShuffled = <T>(arr: T[], seed: string, index: number): T => {
    if (arr.length === 0) throw new Error("Cannot pick from empty array");
    const shuffled = shuffleWithSeed(arr, seed);
    return shuffled[index % shuffled.length];
};

const clampNumber = (value: number, min: number, max: number): number => {
    return Math.max(min, Math.min(max, value));
};

const hasFormatOverlap = (formats: MediumFormat[], desired?: MediumFormat[]): boolean => {
    if (!desired || desired.length === 0) return true;
    return formats.some(format => desired.includes(format));
};

/**
 * Build a biased schedule (biased items first, then the rest), all shuffled.
 */
const buildBiasedScheduleById = <T extends { id: string }>(
    all: T[],
    biasedIds: string[],
    seed: string
): T[] => {
    const biasSet = new Set(biasedIds);
    const biased = all.filter(item => biasSet.has(item.id));
    const rest = all.filter(item => !biasSet.has(item.id));
    const biasedShuffled = shuffleWithSeed(biased, `${seed}-bias`);
    const restShuffled = shuffleWithSeed(rest, `${seed}-rest`);
    return [...biasedShuffled, ...restShuffled];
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
export const selectMedium = (
    domainId: string,
    seed: string,
    itemIndex: number,
    options?: MediumSelectionOptions
): MediumKey => {
    const preferredMediums = DOMAIN_TO_MEDIUM_MAP[domainId];
    const allMediums = Object.keys(MEDIUMS) as MediumKey[];
    const domainPool = preferredMediums && preferredMediums.length > 0 ? preferredMediums : allMediums;

    const filterBy = (pool: MediumKey[], opts?: MediumSelectionOptions): MediumKey[] => {
        return pool.filter(key => {
            const config = MEDIUMS[key];
            const formatOk = opts?.preferredFormats ? opts.preferredFormats.includes(config.format) : true;
            const minWordsOk = typeof opts?.minWords === "number" ? config.maxWords >= opts.minWords : true;
            return formatOk && minWordsOk;
        });
    };

    const formatOnly: MediumSelectionOptions | undefined = options?.preferredFormats
        ? { preferredFormats: options.preferredFormats }
        : undefined;
    const minOnly: MediumSelectionOptions | undefined = typeof options?.minWords === "number"
        ? { minWords: options.minWords }
        : undefined;

    const candidates =
        filterBy(domainPool, options).length > 0 ? filterBy(domainPool, options) :
        filterBy(domainPool, minOnly).length > 0 ? filterBy(domainPool, minOnly) :
        filterBy(domainPool, formatOnly).length > 0 ? filterBy(domainPool, formatOnly) :
        domainPool.length > 0 ? domainPool :
        filterBy(allMediums, options).length > 0 ? filterBy(allMediums, options) :
        filterBy(allMediums, minOnly).length > 0 ? filterBy(allMediums, minOnly) :
        filterBy(allMediums, formatOnly).length > 0 ? filterBy(allMediums, formatOnly) :
        allMediums;

    return pickFromShuffled(candidates, seed, itemIndex);
};

/**
 * Select a speech act with persona bias.
 */
export const selectSpeechAct = (persona: number, seed: string, itemIndex: number): SpeechActConfig => {
    const biasedActIds = PERSONA_SPEECH_ACT_BIAS[persona] || [];
    const schedule = buildBiasedScheduleById(SPEECH_ACTS, biasedActIds, seed);
    return schedule[itemIndex % schedule.length];
};

/**
 * Select a length tier using per-level mix.
 */
export const selectLengthTier = (level: number, seed: string, itemIndex: number): LengthTierId => {
    const mix = FEED_CONFIG.lengthMixByLevel[level] || FEED_CONFIG.lengthMixByLevel[3];
    const schedule = shuffleWithSeed(mix, seed);
    return schedule[itemIndex % schedule.length];
};

/**
 * Select a content form based on proficiency and length tier.
 */
export const selectContentForm = (
    level: number,
    lengthTier: LengthTierId,
    seed: string,
    itemIndex: number
): ContentFormConfig => {
    const filtered = CONTENT_FORMS.filter(form => {
        if (form.minLevel > level) return false;
        if (form.maxLevel && form.maxLevel < level) return false;
        if (form.lengthTiers && form.lengthTiers.length > 0) {
            return form.lengthTiers.includes(lengthTier);
        }
        return true;
    });
    return pickFromShuffled(filtered.length > 0 ? filtered : CONTENT_FORMS, seed, itemIndex);
};

/**
 * Select a narrator mode based on proficiency and (optionally) preferred formats.
 */
export const selectNarratorMode = (
    level: number,
    seed: string,
    itemIndex: number,
    preferredFormats?: MediumFormat[]
): NarratorModeConfig => {
    const filtered = NARRATOR_MODES.filter(mode => {
        if (mode.minLevel > level) return false;
        if (mode.maxLevel && mode.maxLevel < level) return false;
        if (preferredFormats && preferredFormats.length > 0) {
            return hasFormatOverlap(mode.preferredFormats, preferredFormats);
        }
        return true;
    });
    return pickFromShuffled(filtered.length > 0 ? filtered : NARRATOR_MODES, seed, itemIndex);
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
    topicOverride?: TopicOverride | string
): { topic: string; domainId: string; isExploration: boolean } => {
    if (topicOverride) {
        const normalized = typeof topicOverride === "string"
            ? { topic: topicOverride }
            : topicOverride;
        return {
            topic: normalized.topic,
            domainId: normalized.domainId || "custom",
            isExploration: normalized.isExploration ?? false,
        };
    }

    if (!user.domains || user.domains.length === 0) {
        return { topic: "general conversation", domainId: "general", isExploration: false };
    }

    // Roll for exploration
    const explorationRoll = seededRandom(`${seed}-exploration-${itemIndex}`);
    const isExploration = explorationRoll < ENTROPY_CONFIG.explorationRate;

    // Shuffle and pick a source domain
    const shuffled = shuffleWithSeed(user.domains, `${seed}-domains`);
    const sourceDomainId = shuffled[itemIndex % shuffled.length];

    if (isExploration) {
        // Pick an adjacent topic
        const adjacentList = ADJACENT_TOPICS[sourceDomainId] || [];
        if (adjacentList.length > 0) {
            const adjacentTopic = pickFromShuffled(adjacentList, `${seed}-adjacent-${sourceDomainId}`, itemIndex);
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
export const selectAngle = (seed: string, itemIndex: number): AngleDirective => {
    return pickFromShuffled(ANGLE_DIRECTIVES, seed, itemIndex);
};

/**
 * Select a tone with persona bias.
 */
export const selectTone = (persona: number, seed: string, itemIndex: number): ToneConfig => {
    const biasedToneIds = PERSONA_TONE_BIAS[persona] || [];
    const useWildcard = seededRandom(`${seed}-wildcard-${itemIndex}`) < ENTROPY_CONFIG.wildcardToneRate || biasedToneIds.length === 0;

    if (!useWildcard) {
        const schedule = buildBiasedScheduleById(TONES, biasedToneIds, seed);
        return schedule[itemIndex % schedule.length];
    }

    return pickFromShuffled(TONES, seed, itemIndex);
};

/**
 * Select a take (stance) with persona bias.
 */
export const selectTake = (persona: number, seed: string, itemIndex: number): TakeConfig => {
    const biasedTakeIds = PERSONA_TAKE_BIAS[persona] || [];
    const useWildcard = seededRandom(`${seed}-wildcard-${itemIndex}`) < ENTROPY_CONFIG.wildcardTakeRate || biasedTakeIds.length === 0;

    if (!useWildcard) {
        const schedule = buildBiasedScheduleById(TAKES, biasedTakeIds, seed);
        return schedule[itemIndex % schedule.length];
    }

    return pickFromShuffled(TAKES, seed, itemIndex);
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
    const contextId = pickFromShuffled(compatibleIds, `${seed}-number-context`, 0);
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
    topicOverride?: TopicOverride | string,
    seedSalt: string = "default"
): ContentScenario => {
    const today = new Date().toISOString().split("T")[0];
    const baseSeed = `${seedSalt}-${user.persona}-${today}`;

    // 1. Topic with exploration
    const { topic, domainId, isExploration } = selectTopicWithExploration(
        user,
        itemIndex,
        baseSeed,
        topicOverride
    );

    // 2. Length tier mix
    const lengthTier = selectLengthTier(user.proficiency, `${baseSeed}-length-tier`, itemIndex);
    const lengthConfig = FEED_CONFIG.lengthTiers[lengthTier];

    // 3. Content form (structure) and narrator mode
    const contentForm = selectContentForm(user.proficiency, lengthTier, `${baseSeed}-form`, itemIndex);
    const narratorMode = selectNarratorMode(
        user.proficiency,
        `${baseSeed}-narrator`,
        itemIndex,
        contentForm.preferredFormats
    );

    // 4. Medium based on domain, form, narrator, and length constraints
    const complexity = FEED_CONFIG.complexity[user.proficiency] || FEED_CONFIG.complexity[3];
    const scaledMin = Math.round(complexity.wordCount[0] * lengthConfig.wordCountMultiplier);
    const scaledMax = Math.round(complexity.wordCount[1] * lengthConfig.wordCountMultiplier);
    const preferredFormats = Array.from(new Set([
        ...contentForm.preferredFormats,
        ...narratorMode.preferredFormats,
    ]));
    const medium = selectMedium(domainId, `${baseSeed}-medium`, itemIndex, {
        preferredFormats,
        minWords: scaledMin,
    });
    const mediumConfig = MEDIUMS[medium];

    // 5. Speech act based on persona
    const speechAct = selectSpeechAct(user.persona, `${baseSeed}-act`, itemIndex);

    // 6. Grime constraints based on level
    const grimeConstraints = getGrimeConstraints(user.proficiency);

    // 7. Angle directive (how to approach)
    const angleDirective = selectAngle(`${baseSeed}-angle`, itemIndex);

    // 8. Tone (emotional coloring)
    const tone = selectTone(user.persona, `${baseSeed}-tone`, itemIndex);

    // 9. Take (stance)
    const take = selectTake(user.persona, `${baseSeed}-take`, itemIndex);

    // 10. Jittered word count based on level + length tier, capped by medium
    const baseTarget = Math.round((scaledMin + scaledMax) / 2);
    const jittered = getJitteredWordCount(baseTarget, `${baseSeed}-length-${itemIndex}`);
    const clamped = clampNumber(jittered, scaledMin, scaledMax);
    const targetWordCount = Math.min(clamped, mediumConfig.maxWords);

    const paragraphBase = Math.round(complexity.paragraphs * lengthConfig.paragraphMultiplier);
    const paragraphTarget = clampNumber(paragraphBase, lengthConfig.minParagraphs, lengthConfig.maxParagraphs);

    // 11. Vocab seed count based on medium
    const vocabSeedCount = VOCAB_SEEDS_PER_MEDIUM[medium] || 2;

    // 12. Number context (7th entropy dimension)
    const numberContext = selectNumberContext(domainId, `${baseSeed}-number-${itemIndex}`);

    return {
        medium,
        mediumConfig,
        speechAct,
        grimeConstraints,
        topic,
        topicDomainId: domainId,
        lengthTier,
        lengthConfig,
        paragraphTarget,
        narratorMode,
        contentForm,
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
    specificTopics?: (TopicOverride | string | undefined)[],
    seedSalt: string = "default"
): ContentScenario[] => {
    return Array.from({ length: count }, (_, i) =>
        selectScenario(user, i, specificTopics?.[i], seedSalt)
    );
};
