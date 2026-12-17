import { MenuView } from '@expo/ui/community/menu';
import { useState } from 'react';
import { View } from 'react-native';
import { useColors } from '@/theme/appearance';
import type { ActionMenuProps } from './action-menu-types';

export type { ActionMenuItem, ActionMenuProps } from './action-menu-types';

export function ActionMenu({ title, label, items, onSelect, children, disabled, fill }: ActionMenuProps) {
  const colors = useColors();
  const [width, setWidth] = useState<number>();
  if (disabled) return <View style={{ opacity: 0.45 }}>{children}</View>;
  const size = fill && width ? { width } : undefined;
  const menu = <MenuView title={title} colorScheme={colors.dark ? 'dark' : 'light'} style={size}
    actions={items.map(item => ({
      id: item.id, title: item.title, image: item.sf, state: item.checked === undefined ? undefined : item.checked ? 'on' : 'off',
      attributes: { destructive: item.destructive, disabled: item.disabled },
    }))}
    onPressAction={({ nativeEvent }) => onSelect(nativeEvent.event)}>
    <View accessible accessibilityRole="button" accessibilityLabel={label} style={size}>{children}</View>
  </MenuView>;
  return fill ? <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>{menu}</View> : menu;
}
