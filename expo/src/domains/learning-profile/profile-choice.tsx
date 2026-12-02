import { Check } from 'lucide-react-native';
import type { ComponentProps, ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Label, useColors } from '@/components/ui';

type KeyEvent = Parameters<NonNullable<ComponentProps<typeof Pressable>['onKeyDown']>>[0];

function selectAdjacentRadio(event: KeyEvent) {
  const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.nativeEvent.key];
  if (!offset) return;
  const control = event.currentTarget as unknown as HTMLElement;
  const group = control.closest('[role="radiogroup"]');
  if (!group) return;
  const options = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]:not([aria-disabled="true"])'));
  const index = options.indexOf(control);
  if (index < 0) return;
  event.preventDefault();
  const next = options[(index + offset + options.length) % options.length];
  next.focus();
  next.click();
}

export function ProfileChoice({ label, detail, selected, onPress, multiple, disabled, style, leading, accessibilityLabel }: {
  label: string; detail?: string; selected: boolean; onPress: () => void;
  multiple?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; leading?: ReactNode; accessibilityLabel?: string;
}) {
  const p = useColors();
  return <Pressable accessibilityRole={multiple ? 'checkbox' : 'radio'}
    accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress}
    {...Platform.OS === 'web' && !multiple && { onKeyDown: selectAdjacentRadio }}
    style={({ pressed }) => [{
      flexDirection: 'row', alignItems: 'center', minHeight: 48, minWidth: 0, gap: 10, padding: 12,
      borderRadius: 12, borderWidth: 1, borderColor: selected ? p.accent : p.border,
      backgroundColor: selected ? p.accentSoft : p.card, opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
    }, style]}>
    {leading}
    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
      <Label style={{ fontFamily: 'Inter-SemiBold', fontSize: 14 }}>{label}</Label>
      {!!detail && <Label variant="caption">{detail}</Label>}
    </View>
    <View style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: selected ? p.accent : p.muted,
      borderRadius: multiple ? 4 : 9, alignItems: 'center', justifyContent: 'center',
      backgroundColor: selected && multiple ? p.accent : 'transparent' }}>
      {selected && (multiple ? <Check size={13} color={p.onAccent} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: p.accent }} />)}
    </View>
  </Pressable>;
}
