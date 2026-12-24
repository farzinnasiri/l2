import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Label, useColors } from '@/components/ui';
import type { CoachDock } from '@/shell/coach-dock';
import { radius, space } from '@/theme/tokens';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';

export function CoachDockBar({ dock, bare = false, inline = false, face = true, label, leading, trailing }: {
  dock: CoachDock; bare?: boolean; inline?: boolean; face?: boolean; label?: ReactNode; leading?: ReactNode; trailing?: ReactNode;
}) {
  const colors = useColors();
  const { coach } = dock;
  const surface = !bare && [blur, {
    backgroundColor: colors.card + 'f2', borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth,
    boxShadow: colors.dark ? '0 8px 24px #00000055' : '0 8px 24px #1118271a',
  } as ViewStyle];
  return <View style={styles.row}>
    {leading}
    {coach ? <Pressable accessibilityRole="button" accessibilityLabel={coach.open ? 'Close L2 coach' : coach.label}
      accessibilityState={{ expanded: coach.open, disabled: coach.disabled }} disabled={coach.disabled} onPress={coach.press}
      style={({ pressed }) => [styles.coach, surface, { opacity: pressed || coach.disabled ? .8 : 1 }]}>
      {(face || inline) && <L2Face size={inline ? 26 : 32} expression={coach.expression} doing={coach.doing} />}
      {!inline && (label ?? <Label numberOfLines={1} color={colors.muted} style={styles.label}>{coach.label}</Label>)}
    </Pressable> : <View style={styles.fill} />}
    {trailing}
  </View>;
}

const blur = Platform.OS === 'web' ? { backdropFilter: 'saturate(180%) blur(20px)' } as ViewStyle : undefined;

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  coach: { flex: 1, minHeight: 48, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: space.md,
    paddingLeft: space.sm, paddingRight: space.md },
  label: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20 },
});
