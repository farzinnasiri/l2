import { ArrowUp, Plus } from 'lucide-react-native';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { ActionMenu, type ActionMenuItem } from '@/components/action-menu';
import { Glass, liquidGlass } from '@/components/glass';
import { useColors } from '@/components/ui';

/** Everything on the phone composer is sized from this one height, so + and the pill always line up. */
export const PHONE_COMPOSER_HEIGHT = 44;

/**
 * The phone composer, as in Messages: a glass + beside a glass pill holding the text and its controls. The quick
 * composer over Today and the composer in Chat are both this row, so they look the same.
 * The + is always there (dimmed when it can't be used), so nothing appears or shifts as a conversation loads.
 */
export function PhoneComposerRow({ plusRef, onPlus, plusMenu, plusDisabled, plusLabel = 'Add images or a focus', hidePlus, tint, children }: {
  plusRef?: Ref<ComponentRef<typeof Pressable>>;
  onPlus?: () => void;
  plusMenu?: { items: ActionMenuItem[]; onSelect: (id: string) => void };
  plusDisabled?: boolean;
  plusLabel?: string;
  hidePlus?: boolean;
  /** Tints the glass where what's behind it is busy enough to fight the text. */
  tint?: string;
  children: ReactNode;
}) {
  const p = useColors();
  tint ??= liquidGlass ? p.card + '8c' : undefined;
  const disabled = plusDisabled || (!onPlus && !plusMenu);
  return <View style={styles.row}>
    {!hidePlus && plusMenu && !disabled && <ActionMenu label={plusLabel} items={plusMenu.items} onSelect={plusMenu.onSelect}>
      <Glass interactive tint={tint} style={styles.plus}>
        <View style={styles.plusTarget}><Plus size={22} strokeWidth={2.2} color={p.text} /></View>
      </Glass>
    </ActionMenu>}
    {!hidePlus && !(plusMenu && !disabled) && <Glass interactive tint={tint} style={styles.plus}>
      <Pressable ref={plusRef} accessibilityRole="button" accessibilityLabel={plusLabel} accessibilityState={{ disabled }}
        disabled={disabled} onPress={onPlus} hitSlop={4} style={[styles.plusTarget, { opacity: disabled ? .4 : 1 }]}>
        <Plus size={22} strokeWidth={2.2} color={p.text} />
      </Pressable>
    </Glass>}
    <Glass tint={tint} style={styles.pill}>{children}</Glass>
  </View>;
}

/** Send, inside the pill. It fades in when there is something to send rather than popping. */
export function PhoneSend({ visible, enabled, onPress }: { visible: boolean; enabled: boolean; onPress: () => void }) {
  const p = useColors();
  if (!visible) return null;
  return <Animated.View entering={sendIn} exiting={sendOut}>
    <Pressable accessibilityRole="button" accessibilityLabel="Send message" accessibilityState={{ disabled: !enabled }}
      disabled={!enabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.send, { backgroundColor: enabled ? p.accent : p.text + '1f', transform: [{ scale: pressed ? .92 : 1 }] }]}>
      <ArrowUp size={20} strokeWidth={2.6} color={enabled ? p.onAccent : p.muted} />
    </Pressable>
  </Animated.View>;
}

const sendIn = FadeIn.duration(140).reduceMotion(ReduceMotion.System);
const sendOut = FadeOut.duration(120).reduceMotion(ReduceMotion.System);

const SEND = 34;

export const phoneComposerText = {
  fontFamily: 'Inter-Regular', fontSize: 17, lineHeight: 22,
  paddingTop: (PHONE_COMPOSER_HEIGHT - 22) / 2, paddingBottom: (PHONE_COMPOSER_HEIGHT - 22) / 2,
} as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  plus: { width: PHONE_COMPOSER_HEIGHT, height: PHONE_COMPOSER_HEIGHT, borderRadius: PHONE_COMPOSER_HEIGHT / 2 },
  plusTarget: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pill: { flex: 1, minWidth: 0, minHeight: PHONE_COMPOSER_HEIGHT, borderRadius: PHONE_COMPOSER_HEIGHT / 2,
    flexDirection: 'row', alignItems: 'flex-end', paddingLeft: 14, paddingRight: (PHONE_COMPOSER_HEIGHT - SEND) / 2 },
  send: { width: SEND, height: SEND, borderRadius: SEND / 2, marginBottom: (PHONE_COMPOSER_HEIGHT - SEND) / 2,
    alignItems: 'center', justifyContent: 'center' },
});
