/**
 * Practice Mode Configuration
 * UI mirror of the Convex-owned term selection strategies.
 */
export const PRACTICE_MODES = {
    SMART: 'smart',       // Default: convergent SRS algorithm
    NEWEST: 'newest',     // Prioritize recently added terms
    HARDEST: 'hardest',   // Prioritize struggling terms (high reviews, low level)
    RANDOM: 'random',     // Pure shuffle (respecting cooldowns)
} as const;

export type PracticeMode = typeof PRACTICE_MODES[keyof typeof PRACTICE_MODES];
export type PracticeScope = "all" | "everyday_1000";
