/**
 * Practice System Configuration
 * Single source of truth for all practice mode behavior.
 */
export const PRACTICE_CONFIG = {
    /** Available session sizes */
    SESSION_MODES: {
        QUICK: 5,      // 5 terms = 10 tasks (~5 min)
        STANDARD: 10,  // 10 terms = 20 tasks (~10 min)
    },

    /** Pool distribution weights (target percentages, converge over time) */
    POOL_WEIGHTS: {
        OVERDUE: 0.40,        // 40% - Terms due for review
        FRESH_ADDS: 0.20,     // 20% - Recently added (< 48h)
        BRIDGE: 0.20,         // 20% - Contextually related
        STALE_NEW: 0.10,      // 10% - Older level 0 terms
        BACKFILL: 0.10,       // 10% - Random from remaining
    },

    /** Backfill priority when pools are empty/insufficient */
    BACKFILL_PRIORITY: [
        'overdue',      // Try overdue first
        'freshAdds',    // Then fresh adds
        'bridge',       // Then bridge
        'staleNew',     // Then stale new
        'random',       // Finally random
    ] as const,

    /** Session cooldown to prevent immediate reappearance */
    COOLDOWN_HOURS: 12,

    /** Window to consider a term "freshly added" */
    FRESH_WINDOW_HOURS: 48,

    /** Spaced repetition intervals by level (in days) */
    SRS_INTERVALS: [0, 1, 3, 7, 30], // Levels 0, 1, 2, 3, 4

    /** Tasks per term (Context Inference + Sentence Scramble) */
    TASKS_PER_TERM: 2,
} as const;

/**
 * Practice Mode Configuration
 * Defines the available term selection strategies.
 */
export const PRACTICE_MODES = {
    SMART: 'smart',       // Default: convergent SRS algorithm
    NEWEST: 'newest',     // Prioritize recently added terms
    HARDEST: 'hardest',   // Prioritize struggling terms (high reviews, low level)
    RANDOM: 'random',     // Pure shuffle (respecting cooldowns)
} as const;

export type PracticeMode = typeof PRACTICE_MODES[keyof typeof PRACTICE_MODES];
