import { useClerk } from '@clerk/expo';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronRight, ChevronsUpDown, LogOut, Settings } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Label, useColors } from '@/components/ui';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { radius, space, type } from '@/theme/tokens';
import { useL2 } from './l2-provider';

/**
 * The learner's account at the foot of the desktop sidebar: the one place for
 * Settings and signing out on wide screens. Phones keep the avatar in Home's
 * header instead.
 */
export function AccountMenu({ expanded }: { expanded: boolean }) {
  const colors = useColors();
  const play = useInteractionSound();
  const { user } = useL2();
  const { signOut } = useClerk();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const after = useRef<(() => void) | null>(null);
  const name = user?.displayName || user?.email || 'Your account';

  function show() {
    trigger.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height, align: 'start', placement: 'above' });
      setError('');
      setOpen(true);
    });
  }
  const then = (action: () => void) => { after.current = action; setOpen(false); };

  return <>
    <Pressable ref={trigger} {...navItem} accessibilityRole="button" accessibilityLabel={`Account: ${name}`}
      accessibilityState={{ expanded: open }} onPress={show}
      style={[styles.trigger, !expanded && styles.triggerRail, open && { backgroundColor: colors.mutedSurface }]}>
      <Avatar size={expanded ? 32 : 36} />
      {expanded && <>
        <View style={styles.fill}>
          <Label numberOfLines={1} style={styles.name}>{name}</Label>
          {!!user?.email && user.displayName && <Label variant="caption" numberOfLines={1}>{user.email}</Label>}
        </View>
        <ChevronsUpDown size={16} color={colors.muted} aria-hidden />
      </>}
    </Pressable>
    {anchor && <Sheet open={open} title="Account" anchor={anchor} anchorWidth={280} compact
      onClose={() => setOpen(false)} onClosed={() => { const action = after.current; after.current = null; action?.(); }}>
      <View style={styles.heading}>
        <Avatar size={40} />
        <View style={styles.fill}>
          <Label numberOfLines={1} style={styles.name}>{user?.displayName || 'Your account'}</Label>
          {!!user?.email && <Label variant="caption" numberOfLines={1}>{user.email}</Label>}
        </View>
      </View>
      <View style={[styles.rule, { backgroundColor: colors.border }]} />
      <MenuRow Icon={Settings} label="Settings" onPress={() => then(() => { play('navigation.forward'); router.push('/settings'); })} />
      <MenuRow Icon={LogOut} label="Sign out" danger onPress={() => {
        void signOut().then(() => setOpen(false)).catch(() => setError('Could not sign out. Try again.'));
      }} />
      {!!error && <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View>}
    </Sheet>}
  </>;
}

export function Avatar({ size }: { size: number }) {
  const colors = useColors();
  const { user } = useL2();
  const initials = (user?.displayName || user?.email || '').trim().split(/[\s._-]+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'L2';
  return <View style={[styles.avatar, { width: size, height: size, backgroundColor: colors.accentSoft }]}>
    {user?.imageUrl
      ? <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} accessible={false} alt="" />
      : <Label color={colors.onAccentSoft} style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Label>}
  </View>;
}

function MenuRow({ Icon, label, onPress, danger }: { Icon: typeof Settings; label: string; onPress: () => void; danger?: boolean }) {
  const colors = useColors();
  const ink = danger ? colors.danger : colors.text;
  return <Pressable accessibilityRole="button" onPress={onPress} {...navItem}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.mutedSurface : undefined }]}>
    <Icon size={18} color={ink} /><Label color={ink} style={[styles.rowLabel, styles.fill]}>{label}</Label>
    <ChevronRight size={15} color={colors.muted} />
  </Pressable>;
}

const navItem = { dataSet: { l2NavItem: '' } };

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  trigger: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm,
    borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  triggerRail: { justifyContent: 'center', paddingHorizontal: 0 },
  name: { ...type.label, fontSize: 14, lineHeight: 18 },
  avatar: { borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  avatarImage: { width: '100%', height: '100%' },
  initials: { fontFamily: 'Inter-SemiBold' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xs, paddingBottom: space.sm },
  rule: { height: StyleSheet.hairlineWidth, marginBottom: space.xs },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm,
    borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  rowLabel: { ...type.label, fontSize: 15 },
});
