import { Easing, ReduceMotion } from 'react-native-reanimated';
import { MOTION_DURATION, MOTION_EASE_DRAWER, MOTION_EASE_OUT } from '@l2/platform/sensory/motion';

export function motionTiming(speed: keyof typeof MOTION_DURATION, curve: 'standard' | 'drawer' = 'standard') {
  'worklet';
  return {
    duration: MOTION_DURATION[speed] * 1000,
    easing: Easing.bezier(...(curve === 'drawer' ? MOTION_EASE_DRAWER : MOTION_EASE_OUT)),
    reduceMotion: ReduceMotion.System,
  };
}
