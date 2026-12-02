import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Label, useColors } from '@/components/ui';
import type { CoachDock } from '@/shell/coach-dock';
import { radius, space } from '@/theme/tokens';
import { CoachFace } from './coach-face';

/**
 * The dock on phones: the coach (face and what L2 can help with here) and the
 * screen's thumb actions as round buttons on the right. `bare` is the iOS
 * bottom accessory, where the system draws the glass; otherwise each piece
 * draws its own capsule to match the floating tab bar.
 */
export function CoachDockBar({ dock, bare = false, inline = false }: { dock: CoachDock; bare?: boolean; inline?: boolean }) {
  const colors = useColors();
  const { coach, actions } = dock;
  const surface = !bare && [blur, {
    backgroundColor: colors.card + 'f2', borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth,
    boxShadow: colors.dark ? '0 8px 24px #00000055' : '0 8px 24px #1118271a',
  } as ViewStyle];
  return <View style={styles.row}>
    {coach ? <Pressable accessibilityRole="button" accessibilityLabel={coach.open ? 'Close L2 coach' : coach.label}
      accessibilityState={{ expanded: coach.open, disabled: coach.disabled }} disabled={coach.disabled} onPress={coach.press}
      style={({ pressed }) => [styles.coach, surface, { opacity: pressed || coach.disabled ? .8 : 1 }]}>
      <CoachFace size={inline ? 26 : 32} expression={coach.expression} />
      {!inline && <Label numberOfLines={1} color={colors.muted} style={styles.label}>{coach.label}</Label>}
    </Pressable> : <View style={styles.fill} />}
    {actions.map(({ key, label, icon: Icon, onPress }) => <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} hitSlop={4}
      style={({ pressed }) => [styles.action, surface, bare && { backgroundColor: colors.text + '12' }, { opacity: pressed ? .7 : 1 }]}>
      <Icon size={22} color={colors.text} />
    </Pressable>)}
  </View>;
}

const blur = Platform.OS === 'web' ? { backdropFilter: 'saturate(180%) blur(20px)' } as ViewStyle : undefined;

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  coach: { flex: 1, minHeight: 48, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: space.md,
    paddingLeft: space.sm, paddingRight: space.md },
  label: { flex: 1, minWidth: 0, fontSize: 15, lineHeight: 20 },
  action: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
