import { cubicBezier, Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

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

export const cssEasing = {
  out: cubicBezier(...EASE_OUT),
  inOut: cubicBezier(...EASE_IN_OUT),
};

export const webEasing = {
  out: `cubic-bezier(${EASE_OUT.join(',')})`,
  inOut: `cubic-bezier(${EASE_IN_OUT.join(',')})`,
  sheet: `cubic-bezier(${EASE_SHEET.join(',')})`,
};

export const spring = {
  settle: { duration: 400, dampingRatio: 1, reduceMotion: ReduceMotion.System },
  snap: { duration: 400, dampingRatio: 0.8, reduceMotion: ReduceMotion.System },
  sheet: { duration: 300, dampingRatio: 0.86, reduceMotion: ReduceMotion.System },
  indicator: { duration: 280, dampingRatio: 0.9, reduceMotion: ReduceMotion.System },
} as const;

export function motionTiming(speed: keyof typeof duration, curve: keyof typeof easing = 'out') {
  'worklet';
  return { duration: duration[speed], easing: easing[curve], reduceMotion: ReduceMotion.System };
}

export const enter = {
  fade: FadeIn.duration(duration.ui).easing(easing.out).reduceMotion(ReduceMotion.System),
  rise: FadeInDown.duration(duration.surface).easing(easing.out).withInitialValues({ transform: [{ translateY: 8 }] })
    .reduceMotion(ReduceMotion.System),
};

export const exit = {
  fade: FadeOut.duration(duration.fast).easing(easing.out).reduceMotion(ReduceMotion.System),
};

export const glide = LinearTransition.duration(duration.surface).easing(easing.out).reduceMotion(ReduceMotion.System);

export function project(velocity: number, decelerationRate = 0.998) {
  'worklet';
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

export function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  'worklet';
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}
