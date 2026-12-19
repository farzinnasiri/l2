import { useMutation, useQuery } from 'convex/react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { PressableScale } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { ZONE_GOLD } from '@/theme/modes';
import { BatteryLevel } from './battery-glyph';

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

export function ZoneButton({ invitation, battery }: { invitation: ReturnType<typeof useZoneInvitation>; battery?: number | null }) {
  const router = useRouter();
  if (invitation === null) return null;
  const label = invitation?.carryOn ? 'Carry on in the zone' : 'Get in the zone';
  return <PressableScale accessibilityRole="button"
    accessibilityLabel={[label, battery != null && `Language Battery, ${Math.round(battery)} percent`].filter(Boolean).join('. ')}
    onPress={() => { haptic('light'); router.push('/zone'); }}
    contentStyle={styles.button}>
    <Text numberOfLines={1} style={styles.label}>{label}</Text>
    <View style={styles.battery}>
      {battery === undefined ? <Play size={20} color={ZONE_GOLD.ink} fill={ZONE_GOLD.ink} />
        : battery !== null && <BatteryLevel level={Math.round(battery)} color={ZONE_GOLD.ink} fill={ZONE_GOLD.ink} />}
    </View>
  </PressableScale>;
}

const styles = StyleSheet.create({
  button: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 22,
    borderRadius: 22, backgroundColor: ZONE_GOLD.fill, boxShadow: '0 12px 24px -16px #8a5a00b3' },
  label: { flexShrink: 1, fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: ZONE_GOLD.ink },
  battery: { minHeight: 20, justifyContent: 'center' },
});
