export const PRACTICE_MODES = {
    SMART: 'smart',
    NEWEST: 'newest',
    HARDEST: 'hardest',
    RANDOM: 'random',
} as const;

export type PracticeMode = typeof PRACTICE_MODES[keyof typeof PRACTICE_MODES];
export type PracticeScope = "all" | "everyday_1000";
