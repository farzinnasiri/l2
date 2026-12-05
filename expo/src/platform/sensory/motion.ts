/**
 * JS mirrors of the CSS motion tokens in `globals.css` (`--ease-*`,
 * `--duration-*`) for Motion (framer-motion) transitions. Use these instead
 * of re-typing curves so CSS and JS motion stay one vocabulary.
 */
export const MOTION_EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const MOTION_EASE_IN_OUT: [number, number, number, number] = [0.83, 0, 0.17, 1];
export const MOTION_EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1];

/** Seconds: press, fast control state, standard UI change, larger surface. */
export const MOTION_DURATION = {
    press: 0.12,
    fast: 0.16,
    ui: 0.22,
    surface: 0.28,
} as const;
