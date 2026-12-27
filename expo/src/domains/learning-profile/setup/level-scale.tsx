import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { HIGHEST_LEVEL_SCORE, levelName } from '@shared/learning-profile/learner_level';
import { spring } from '@/theme/motion';
import { useStageColors } from './stage';

const BANDS = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function LevelScale({ score, spread, label, bands = !label }: { score: number; spread: number; label?: string; bands?: boolean }) {
  const c = useStageColors();
  const from = Math.max(0, score - spread) / HIGHEST_LEVEL_SCORE;
  const to = Math.min(HIGHEST_LEVEL_SCORE, score + spread) / HIGHEST_LEVEL_SCORE;
  const left = useSharedValue(from);
  const right = useSharedValue(to);
  useEffect(() => {
    left.set(withSpring(from, spring.settle));
    right.set(withSpring(to, spring.settle));
  }, [from, left, right, to]);
  const range = useAnimatedStyle(() => ({ left: `${left.get() * 100}%`, right: `${(1 - right.get()) * 100}%` }));
  return <View accessible accessibilityLabel={`${label ?? 'Level'}: ${levelName(score)}`} style={styles.scale}>
    {!!label && <View style={styles.row}>
      <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      <Text style={[styles.label, { color: c.ink }]}>{levelName(score)}</Text>
    </View>}
    <View style={[styles.track, { backgroundColor: c.veil }]}>
      <Animated.View style={[styles.range, { backgroundColor: c.ink }, range]} />
    </View>
    {bands && <View style={styles.row}>
      {BANDS.map(band => <Text key={band} style={[styles.band, { color: c.quiet }]}>{band}</Text>)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  scale: { gap: 7 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  range: { position: 'absolute', top: 0, bottom: 0, minWidth: 12, borderRadius: 6 },
  band: { flex: 1, textAlign: 'center', fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16 },
  label: { fontFamily: 'Inter-Bold', fontSize: 16, lineHeight: 21 },
});
