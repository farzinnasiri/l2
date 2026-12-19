import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';

export function BatteryGlyph({ level, color, fill, size = 13 }: { level: number; color: string; fill: string; size?: number }) {
  const width = size * 2;
  const inner = width - 6;
  const value = Math.max(0, Math.min(100, level)) / 100;
  const shown = useSharedValue(value);
  useEffect(() => { shown.set(withTiming(value, { ...motionTiming('surface'), duration: 700 })); }, [shown, value]);
  const bar = useAnimatedStyle(() => ({ width: Math.max(2, inner * shown.get()) }));
  return <View style={styles.row} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
    <View style={[styles.case, { width, height: size, borderColor: color, borderRadius: size / 3.4 }]}>
      <Animated.View style={[styles.bar, { backgroundColor: fill, borderRadius: size / 8 }, bar]} />
    </View>
    <View style={[styles.cap, { height: size * 0.38, backgroundColor: color }]} />
  </View>;
}

export function BatteryLevel({ level, color, fill, size = 15 }: { level: number; color: string; fill: string; size?: number }) {
  return <View accessible accessibilityRole="image" accessibilityLabel={`Language Battery, ${level} percent`} style={styles.level}>
    <BatteryGlyph level={level} color={color} fill={fill} />
    <Text style={[styles.percent, { color, fontSize: size, lineHeight: size * 1.35 }]}>{level}%</Text>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 1.5 },
  case: { borderWidth: 1.5, padding: 1.5 },
  bar: { height: '100%' },
  cap: { width: 2, borderTopRightRadius: 2, borderBottomRightRadius: 2 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  percent: { fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'] },
});
