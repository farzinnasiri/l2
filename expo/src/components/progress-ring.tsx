import { Check } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/theme/appearance';
import { motionTiming } from '@/theme/motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * The one progress mark L2 uses, on every platform: a word's stage in the Library, a plan activity, time with
 * the language. Not started shows a dashed track; done turns the ring and the glyph to the success colour with a check.
 */
export function ProgressRing({ progress, size = 40, color, children, label, role = 'progressbar' }: {
  progress: number; size?: number; color?: string; children?: ReactNode; label?: string; role?: 'progressbar' | 'image';
}) {
  const p = useColors();
  const value = Math.max(0, Math.min(1, progress));
  const done = value >= 1;
  const ink = done ? p.success : color ?? p.accent;
  const stroke = size / 8;
  const center = size / 2;
  const radius = size * 0.45 - stroke / 2 + 1;
  const circumference = 2 * Math.PI * radius;
  const shown = useSharedValue(value);
  useEffect(() => { shown.set(withTiming(value, motionTiming('surface'))); }, [shown, value]);
  const arc = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - shown.get()),
    opacity: shown.get() > 0 ? 1 : 0,
  }));
  return <View accessible={!!label} accessibilityRole={label ? role : undefined} accessibilityLabel={label}
    accessibilityValue={label && role === 'progressbar' ? { min: 0, max: 100, now: Math.round(value * 100) } : undefined}
    style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={center} cy={center} r={radius} stroke={p.border} strokeWidth={stroke}
          fill="none" strokeDasharray={value === 0 ? '2 2' : undefined} />
        <AnimatedCircle cx={center} cy={center} r={radius} stroke={ink} strokeWidth={stroke}
          fill="none" strokeLinecap="round" strokeDasharray={[circumference, circumference]} animatedProps={arc} />
      </Svg>
    </View>
    {done ? <Check size={size * 0.35} color={ink} strokeWidth={3} /> : children}
  </View>;
}
