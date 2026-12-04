import { Clock3 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Label, useColors } from '@/components/ui';
import type { SheetAnchor } from '@/components/sheet';
import { CoachHistory } from '@/domains/coaching/coach-history';
import { openSessionFromHistory, sessionRemovedFromHistory } from '@/domains/coaching/history-handoff';
import { radius, space, type } from '@/theme/tokens';
import { useL2 } from './l2-provider';

/** Session history at the foot of the desktop sidebar, reachable from every page. */
export function SidebarHistory({ expanded }: { expanded: boolean }) {
  const colors = useColors();
  const { learningProfileId } = useL2();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  if (!learningProfileId) return null;
  function show() {
    trigger.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height, align: 'start', placement: 'above' });
      setOpen(true);
    });
  }
  return <>
    <Pressable ref={trigger} {...navItem} accessibilityRole="button" accessibilityLabel="Session history"
      accessibilityState={{ expanded: open }} onPress={show}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.item, !expanded && styles.itemRail,
        (open || hovered) && { backgroundColor: colors.mutedSurface }]}>
      <View style={styles.icon}><Clock3 size={20} color={colors.text} strokeWidth={1.75} aria-hidden /></View>
      <Label numberOfLines={1} style={expanded ? styles.label : styles.railLabel}>{expanded ? 'Session history' : 'History'}</Label>
    </Pressable>
    {/* Mounted while closed so the list is ready the moment it opens. */}
    <CoachHistory open={open} learningProfileId={learningProfileId} anchor={anchor}
      onClose={() => setOpen(false)}
      onOpen={id => { setOpen(false); openSessionFromHistory(id); }}
      onRemoved={sessionRemovedFromHistory} />
  </>;
}

const navItem = { dataSet: { l2NavItem: '' } };

const styles = StyleSheet.create({
  item: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md,
    borderRadius: radius.md, cursor: 'pointer' } as ViewStyle,
  itemRail: { flexDirection: 'column', justifyContent: 'center', gap: space.xxs, paddingHorizontal: 0, paddingVertical: space.sm },
  icon: { width: 20, alignItems: 'center' },
  label: { ...type.label, fontSize: 14, flex: 1 },
  railLabel: { ...type.micro, fontSize: 10, lineHeight: 12 },
});
