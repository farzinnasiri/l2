import { Check } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useColors } from '@/theme/appearance';
import { radius, space } from '@/theme/tokens';
import type { ActionMenuProps } from './action-menu-types';
import { Sheet, type SheetAnchor } from './sheet';
import { Label } from './ui';

export type { ActionMenuItem, ActionMenuProps } from './action-menu-types';

/** A menu anchored to its trigger. */
export function ActionMenu({ title, label, items, onSelect, children, disabled, opensUp }: ActionMenuProps) {
  const colors = useColors();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const chosen = useRef<string | null>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  return <>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={label} aria-haspopup="menu"
      accessibilityState={{ expanded: open, disabled }} disabled={disabled}
      style={({ pressed }) => ({ opacity: disabled ? 0.45 : pressed ? 0.7 : 1 })}
      onPress={() => trigger.current?.measureInWindow((x, y, width, height) => {
        setAnchor(opensUp ? { x, y, width, height, align: 'start', placement: 'above' } : { x, y, width, height, align: 'end' });
        setOpen(true);
      })}>
      {children}
    </Pressable>
    <Sheet title={title ?? label} open={open} anchor={anchor} anchorWidth={232} compact focusClose={false}
      onClose={() => setOpen(false)} onClosed={() => {
        const id = chosen.current;
        chosen.current = null;
        if (id) onSelect(id);
      }}>
      <View accessibilityRole="menu">
        {items.map(item => <Pressable key={item.id} accessibilityRole="menuitem" {...hoverable} disabled={item.disabled}
          accessibilityState={{ checked: item.checked, disabled: item.disabled }}
          onPress={() => { chosen.current = item.id; setOpen(false); }}
          style={({ pressed }) => [styles.item, { backgroundColor: pressed ? colors.mutedSurface : 'transparent',
            opacity: item.disabled ? 0.45 : 1 }]}>
          <Label color={item.destructive ? colors.danger : colors.text} style={styles.title}>{item.title}</Label>
          {item.checked && <Check size={16} color={colors.accent} />}
        </Pressable>)}
      </View>
    </Sheet>
  </>;
}

const hoverable = { dataSet: { l2NavItem: '' } };

const styles = StyleSheet.create({
  item: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, borderRadius: radius.sm + 2 },
  title: { flex: 1, fontSize: 14, lineHeight: 20 },
});
