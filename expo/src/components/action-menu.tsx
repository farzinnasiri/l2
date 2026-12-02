import { MenuView } from '@expo/ui/community/menu';
import { View } from 'react-native';
import { useColors } from '@/theme/appearance';
import type { ActionMenuProps } from './action-menu-types';

export type { ActionMenuItem, ActionMenuProps } from './action-menu-types';

/** The platform menu: a SwiftUI Menu on iOS and a Material dropdown on Android. */
export function ActionMenu({ title, label, items, onSelect, children, disabled }: ActionMenuProps) {
  const colors = useColors();
  if (disabled) return <View style={{ opacity: 0.45 }}>{children}</View>;
  return <MenuView title={title} colorScheme={colors.dark ? 'dark' : 'light'}
    actions={items.map(item => ({
      id: item.id, title: item.title, image: item.sf, state: item.checked ? 'on' : 'off',
      attributes: { destructive: item.destructive, disabled: item.disabled },
    }))}
    onPressAction={({ nativeEvent }) => onSelect(nativeEvent.event)}>
    <View accessible accessibilityRole="button" accessibilityLabel={label}>{children}</View>
  </MenuView>;
}
