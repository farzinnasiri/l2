import { MOTION_DURATION, MOTION_EASE_OUT } from "@/platform/sensory/motion";

/**
 * Practice uses the shared motion vocabulary plus its own deliberate
 * exceptions: a settling spring for free-placement reordering and the
 * perceptual holds that let learners connect an answer to its result.
 */
export const PRACTICE_MOTION = {
    fast: MOTION_DURATION.fast,
    ui: MOTION_DURATION.ui,
    surface: MOTION_DURATION.surface,
    easeOut: MOTION_EASE_OUT,
    layoutSpring: {
        type: "spring" as const,
        duration: 0.5,
        bounce: 0.2,
    },
};

export const PRACTICE_RESULT_HOLD_MS = 650;
export const PRACTICE_ERROR_HOLD_MS = 450;
