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
    maxDailyItems: 5,

    /** Don't generate new content if user has >= this many unread items */
    maxUnreadBeforeBlock: 10,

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
