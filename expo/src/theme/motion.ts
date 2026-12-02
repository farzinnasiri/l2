import { cubicBezier, Easing, FadeIn, FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';

/**
 * The Expo motion vocabulary. Every duration, curve and spring in the app
 * comes from here. Screen transitions, tab switches and sheets on iOS and
 * Android are the platform's own and are not listed.
 *
 * - Press feedback and small state changes use `duration.press` / `duration.fast`.
 * - Things entering or leaving use ease-out; things moving on screen use ease-in-out.
 * - Anything a finger moved settles with a spring that receives the finger's velocity.
 */
export const duration = {
  press: 120,
  fast: 160,
  ui: 200,
  surface: 260,
} as const;

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
const EASE_SHEET = [0.32, 0.72, 0, 1] as const;

export const easing = {
  out: Easing.bezier(...EASE_OUT),
  inOut: Easing.bezier(...EASE_IN_OUT),
  sheet: Easing.bezier(...EASE_SHEET),
};

/** For Reanimated CSS transitions (`transitionTimingFunction`). */
export const cssEasing = {
  out: cubicBezier(...EASE_OUT),
  inOut: cubicBezier(...EASE_IN_OUT),
};

/** CSS cubic-bezier strings for web-only WAAPI and stylesheet transitions. */
export const webEasing = {
  out: `cubic-bezier(${EASE_OUT.join(',')})`,
  inOut: `cubic-bezier(${EASE_IN_OUT.join(',')})`,
  sheet: `cubic-bezier(${EASE_SHEET.join(',')})`,
};

export const spring = {
  /** Settle without overshoot. */
  settle: { duration: 400, dampingRatio: 1, reduceMotion: ReduceMotion.System },
  /** Snap back or reposition after a drag. */
  snap: { duration: 400, dampingRatio: 0.8, reduceMotion: ReduceMotion.System },
  /** Sheets and drawers. */
  sheet: { duration: 300, dampingRatio: 0.86, reduceMotion: ReduceMotion.System },
  /** Selection indicators that slide between peers. */
  indicator: { duration: 280, dampingRatio: 0.9, reduceMotion: ReduceMotion.System },
} as const;

export function motionTiming(speed: keyof typeof duration, curve: keyof typeof easing = 'out') {
  'worklet';
  return { duration: duration[speed], easing: easing[curve], reduceMotion: ReduceMotion.System };
}

/**
 * Layout animation presets. Use `enter.fade` for content that replaces other
 * content in place, `enter.rise` for content the learner caused to appear
 * (a reply, a result), and `exit.fade` when something leaves.
 */
export const enter = {
  fade: FadeIn.duration(duration.ui).easing(easing.out).reduceMotion(ReduceMotion.System),
  rise: FadeInDown.duration(duration.surface).easing(easing.out).withInitialValues({ transform: [{ translateY: 8 }] })
    .reduceMotion(ReduceMotion.System),
};

export const exit = {
  fade: FadeOut.duration(duration.fast).easing(easing.out).reduceMotion(ReduceMotion.System),
};

/** Where a flick would come to rest: Apple's exponential decay projection. */
export function project(velocity: number, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/** Resistance past an edge: the further past, the less the element follows. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
