import { useEffect, useId, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing, interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ZONE_GOLD } from '@/theme/modes';

const AMBER = '#f2a33a';
const FRESH = '#a9d46c';
const SHEEN = [0, 0.45, 0];

function Gradient({ colors, opacities }: { colors: readonly string[]; opacities?: number[] }) {
  const id = useId();
  return <Svg style={StyleSheet.absoluteFill}>
    <Defs>
      <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
        {colors.map((color, index) => <Stop key={index} offset={index / (colors.length - 1)} stopColor={color} stopOpacity={opacities?.[index] ?? 1} />)}
      </LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill={`url(#${id})`} />
  </Svg>;
}

/** The colours the Language Battery charges through: amber when low, Zone gold, then fresh green near full. */
export function energyColors(level: number) {
  return [
    interpolateColor(level, [0, 100], [AMBER, ZONE_GOLD.fill]),
    interpolateColor(level, [0, 55, 100], [AMBER, ZONE_GOLD.fill, FRESH]),
  ] as const;
}

/** The Language Battery as flowing energy: it fills to `level` (0–100), coloured by how full it is. */
export function EnergyBar({ level, from, height, round, track = ZONE_GOLD.soft, duration = 900, style }: {
  level: number; from?: number; height?: number; round: number; track?: string; duration?: number; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, level));
  const shown = useSharedValue(from ?? clamped);
  const [width, setWidth] = useState(0);
  const sheen = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(clamped, { duration: reduced ? 0 : duration, easing: Easing.out(Easing.cubic) }));
  }, [shown, clamped, duration, reduced]);
  useEffect(() => {
    if (reduced || clamped === 0) return;
    sheen.set(0);
    sheen.set(withRepeat(withSequence(withDelay(1600, withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) })), withTiming(0, { duration: 0 })), -1));
  }, [sheen, reduced, clamped]);
  const fill = useAnimatedStyle(() => ({ width: `${shown.get()}%` }));
  const band = width * 0.45;
  const flow = useAnimatedStyle(() => ({ transform: [{ translateX: -band + sheen.get() * (width + band) }] }));
  const [low, high] = energyColors(clamped);
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={[styles.track, { borderRadius: round, backgroundColor: track }, height !== undefined && { height }, style]}>
    <Animated.View style={[styles.fill, { borderRadius: round }, fill]}>
      <Gradient colors={[low, high]} />
    </Animated.View>
    <Animated.View style={[styles.fill, { borderRadius: round }, fill]}>
      {width > 0 && <Animated.View style={[styles.sheen, { width: band }, flow]}>
        <Gradient colors={['#ffffff', '#ffffff', '#ffffff']} opacities={SHEEN} />
      </Animated.View>}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  track: { overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
  sheen: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});
