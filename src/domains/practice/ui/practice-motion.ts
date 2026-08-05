export const PRACTICE_MOTION = {
    fast: 0.16,
    ui: 0.22,
    surface: 0.28,
    easeOut: [0.22, 1, 0.36, 1] as [number, number, number, number],
    layoutSpring: {
        type: "spring" as const,
        duration: 0.5,
        bounce: 0.2,
    },
};

export const PRACTICE_RESULT_HOLD_MS = 650;
export const PRACTICE_ERROR_HOLD_MS = 450;
