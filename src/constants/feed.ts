// =============================================================================
// FEED CONFIGURATION - Single Source of Truth
// =============================================================================
// All configurable behavior for the Daily Digest feature lives here.
// Modify these values to adjust content generation, UI, and business logic.

export type ComplexityConfig = {
    wordCount: [number, number];
    sentenceLength: [number, number];
    paragraphs: number;
};

export type LengthTierId = 'very_short' | 'short' | 'medium' | 'long' | 'story';

export type LengthTierConfig = {
    label: string;
    wordCountMultiplier: number;
    paragraphMultiplier: number;
    minParagraphs: number;
    maxParagraphs: number;
};

export const FEED_CONFIG = {
    // =========================================================================
    // Feature Identity
    // =========================================================================
    featureName: "Daily Digest",
    featureRoute: "/feed",

    // =========================================================================
    // AI Model Configuration
    // =========================================================================
    model: "gemini-3-flash-preview",
    thinkingLevel: "LOW" as const,
    qualityPassEnabled: true,
    qualityPassTemperature: 0.6,
    topicIdeaPoolSize: 18,
    topicIdeaTemperature: 1.2,
    topicIdeaExplorationRatio: 0.4,

    // =========================================================================
    // Content Generation Rules
    // =========================================================================
    /** Number of content items generated per day */
    maxDailyItems: 20,

    /** Number of items per generation batch */
    batchSize: 5,

    /** Don't generate new content if user has >= this many unread items */
    maxUnreadBeforeBlock: 15,

    /** 
     * Content complexity mapping by proficiency level.
     * Key = proficiency (1-6), Value = complexity settings
     */
    complexity: {
        1: { wordCount: [50, 80], sentenceLength: [5, 8], paragraphs: 1 },
        2: { wordCount: [80, 120], sentenceLength: [6, 10], paragraphs: 1 },
        3: { wordCount: [120, 180], sentenceLength: [8, 12], paragraphs: 2 },
        4: { wordCount: [180, 250], sentenceLength: [10, 15], paragraphs: 2 },
        5: { wordCount: [250, 350], sentenceLength: [12, 18], paragraphs: 3 },
        6: { wordCount: [350, 500], sentenceLength: [15, 25], paragraphs: 4 },
    } as Record<number, ComplexityConfig>,

    /**
     * Length tiers applied on top of proficiency complexity.
     * These drive batch variety (very short -> story) without breaking level rules.
     */
    lengthTiers: {
        very_short: { label: "Very Short", wordCountMultiplier: 0.45, paragraphMultiplier: 0.5, minParagraphs: 1, maxParagraphs: 1 },
        short: { label: "Short", wordCountMultiplier: 0.7, paragraphMultiplier: 0.75, minParagraphs: 1, maxParagraphs: 2 },
        medium: { label: "Medium", wordCountMultiplier: 1.0, paragraphMultiplier: 1.0, minParagraphs: 1, maxParagraphs: 3 },
        long: { label: "Long", wordCountMultiplier: 1.35, paragraphMultiplier: 1.3, minParagraphs: 2, maxParagraphs: 4 },
        story: { label: "Story", wordCountMultiplier: 1.75, paragraphMultiplier: 1.6, minParagraphs: 3, maxParagraphs: 5 },
    } as Record<LengthTierId, LengthTierConfig>,

    /**
     * Per-level batch mix for length tiers (shuffled per batch).
     * Items cycle if batch size differs from this list.
     */
    lengthMixByLevel: {
        1: ['very_short', 'short', 'short', 'medium', 'short'],
        2: ['very_short', 'short', 'medium', 'short', 'medium'],
        3: ['short', 'medium', 'short', 'medium', 'long'],
        4: ['short', 'medium', 'medium', 'long', 'story'],
        5: ['medium', 'medium', 'long', 'long', 'story'],
        6: ['medium', 'long', 'long', 'story', 'story'],
    } as Record<number, LengthTierId[]>,

    /**
     * Persona writing styles for AI content generation.
     * Key = persona ID (1-5), Value = style description
     */
    personaStyles: {
        1: "casual and street-smart, using real slang, contractions, and raw language",
        2: "journalistic and objective, with sophisticated vocabulary and structured sentences",
        3: "philosophical and contemplative, with thought-provoking and evocative language",
        4: "energetic and motivational, with short punchy sentences and high intensity",
        5: "cultural and idiomatic, teaching regional expressions and local nuances",
    } as Record<number, string>,

    // =========================================================================
    // UI Configuration
    // =========================================================================
    /** Badge color thresholds for unread count */
    badgeThresholds: {
        normal: 4,    // Blue badge: 1-4 unread
        warning: 9,   // Orange badge: 5-9 unread
        // Red badge: 10+ unread
    },

    /** Days after which unread content is considered "stale" */
    staleContentDays: 1,

    // =========================================================================
    // Reading Experience
    // =========================================================================
    readingModes: ['sentence', 'paragraph', 'article'] as const,
    defaultReadingMode: 'paragraph' as const,

    /** Auto-archive content when marked complete */
    autoArchiveOnComplete: true,

    /** Show archive/bookmarks tabs in the feed */
    showArchiveTab: true,
    showBookmarksTab: true,

    // =========================================================================
    // Firestore Collection Names
    // =========================================================================
    collections: {
        digest: "digest",
        generationLog: "digestMeta/generationLog",
    },
} as const;

// Type export for external use
export type FeedConfig = typeof FEED_CONFIG;
