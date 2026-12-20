import { useMutation, useQuery } from 'convex/react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { PressableScale } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { enter } from '@/theme/motion';
import { ZONE_GOLD } from '@/theme/modes';
import { EnergyBar } from './energy-bar';

const zone = api.domains.zone.interface;

export function useZoneInvitation(learningProfileId: Id<'learningProfiles'>) {
  const invitation = useQuery(zone.invitation, { learningProfileId });
  const prepare = useMutation(zone.prepare);
  useQuery(zone.session, invitation ? { learningProfileId } : 'skip');
  const enabled = Boolean(invitation);
  useFocusEffect(useCallback(() => {
    if (enabled) void prepare({ learningProfileId }).catch(() => {});
  }, [enabled, learningProfileId, prepare]));
  return invitation;
}

function invite(level: number | null, carryOn: boolean) {
  if (carryOn) return 'Carry on in the zone';
  if (level === null || level < NEARLY) return 'Get in the zone';
  return level >= 100 ? 'You’re in the zone' : 'Nearly in the zone';
}

const NEARLY = 75;

export function ZoneButton({ invitation, battery }: { invitation: ReturnType<typeof useZoneInvitation>; battery?: number | null }) {
  const router = useRouter();
  const level = battery == null ? null : Math.max(0, Math.min(100, Math.round(battery)));
  const [shown, setShown] = useState(level);
  const pop = useSharedValue(1);
  useFocusEffect(useCallback(() => {
    if (level === shown) return;
    setShown(level);
    if (level === null || shown === null || level <= shown) return;
    if (level >= 100) {
      haptic('success');
      pop.set(withSequence(withTiming(1.05, { duration: 220 }), withSpring(1, { damping: 9, stiffness: 180 })));
    } else haptic('soft');
  }, [level, shown, pop]));
  const bounce = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));
  if (invitation === null) return null;
  const label = invite(shown, Boolean(invitation?.carryOn));
  return <Animated.View style={bounce}>
    <PressableScale accessibilityRole="button"
      accessibilityLabel={[label, shown !== null && `Language Battery, ${shown} percent`].filter(Boolean).join('. ')}
      onPress={() => { haptic('light'); router.push('/zone'); }}
      contentStyle={[styles.button, shown === null && { backgroundColor: ZONE_GOLD.fill }]}>
      {shown !== null && <EnergyBar level={shown} round={22} duration={1400} style={StyleSheet.absoluteFill} />}
      <Animated.Text key={label} entering={enter.fade} numberOfLines={1} style={styles.label}>{label}</Animated.Text>
      <View style={styles.battery}>
        {shown === null ? <Play size={20} color={ZONE_GOLD.ink} fill={ZONE_GOLD.ink} />
          : <Text style={styles.percent}>{shown}%</Text>}
      </View>
    </PressableScale>
  </Animated.View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 22,
    borderRadius: 22, backgroundColor: ZONE_GOLD.soft, boxShadow: '0 12px 24px -16px #8a5a00b3' },
  label: { flexShrink: 1, fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: ZONE_GOLD.ink },
  battery: { minHeight: 20, justifyContent: 'center' },
  percent: { fontFamily: 'Inter-Bold', fontSize: 15, lineHeight: 20, color: ZONE_GOLD.ink, fontVariant: ['tabular-nums'] },
});
