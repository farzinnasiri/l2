import type { ComponentRef, ComponentType, ReactNode, Ref } from 'react';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { SoundRole } from '@l2/platform/sensory/sensory-ui/config/sound-roles';
import { uiLayout } from '@/theme/layout';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';

import { useColors } from '@/theme/appearance';

export { ColorsContext, palette, useColors, type Appearance, type ThemeColor } from '@/theme/appearance';

type LabelVariant = 'title' | 'heading' | 'body' | 'muted' | 'caption';
export function Label({ children, color, style, variant = 'body', ...textProps }: {
  children: ReactNode;
  color?: string;
  style?: StyleProp<TextStyle>;
  variant?: LabelVariant;
} & Pick<TextProps, 'accessibilityLabel' | 'accessibilityLanguage' | 'accessibilityLiveRegion' | 'numberOfLines'>) {
  const colors = useColors();
  return (
    <Text {...textProps} accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      aria-level={variant === 'title' ? 1 : variant === 'heading' ? 2 : undefined}
      style={[styles.text, styles[variant], { color: color ?? (variant === 'caption' || variant === 'muted' ? colors.muted : colors.text) }, style]}>
      {children}
    </Text>
  );
}

export function Button({ label, onPress, disabled, selected, sound, icon: Icon, iconAfter, style, variant = 'primary' }: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  sound?: SoundRole;
  icon?: ComponentType<{ size: number; color: string }>;
  iconAfter?: boolean;
  style?: StyleProp<ViewStyle>;
  variant?: 'primary' | 'secondary' | 'ghost';
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const primary = variant === 'primary';
  const icon = Icon && <Icon size={16} color={primary ? colors.onAccent : colors.text} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled} onPress={() => { if (sound) play(sound); onPress(); }}
      style={({ pressed }) => [styles.button, {
        borderColor: variant === 'secondary' ? colors.border : 'transparent',
        backgroundColor: primary ? colors.accent : variant === 'secondary' ? colors.card : 'transparent',
        opacity: disabled ? 0.45 : pressed ? 0.78 : 1,
      }, Icon && styles.iconLabel, style]}>
      {!iconAfter && icon}
      <Label color={primary ? colors.onAccent : colors.text} style={styles.buttonLabel}>{label}</Label>
      {iconAfter && icon}
    </Pressable>
  );
}

export function IconButton({ ref, icon: Icon, label, onPress, disabled, selected, color, size = 20 }: {
  ref?: Ref<ComponentRef<typeof Pressable>>;
  icon: ComponentType<{ size: number; color: string }>;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  color?: string;
  size?: number;
}) {
  const p = useColors();
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, {
      backgroundColor: pressed || selected ? p.mutedSurface : 'transparent',
      opacity: disabled ? 0.45 : 1,
    }]}>
    <Icon size={size} color={color ?? (selected ? p.accent : p.muted)} />
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Label variant="caption">{label}</Label>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
        style={[styles.text, styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }, props.style]} />
    </View>
  );
}

export function Card({ children, style, variant = 'plain' }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'plain' | 'raised' | 'quiet' | 'elevated';
}) {
  const colors = useColors();
  return <View style={[styles.card, variant === 'raised' && styles.raisedCard, {
    backgroundColor: variant === 'quiet' ? colors.accentSurface : colors.card,
    borderColor: colors.border,
  }, variant === 'elevated' && {
    borderRadius: 24,
    borderWidth: colors.dark ? 1 : 0,
    boxShadow: colors.dark ? '0 10px 35px #00000033' : '0 10px 35px #1118270d, 0 1px 3px #11182708',
    padding: 22,
  }, style]}>{children}</View>;
}

export function Screen({ children, scroll = true, title, subtitle }: {
  children?: ReactNode;
  scroll?: boolean;
  title?: string;
  subtitle?: string;
}) {
  const colors = useColors();
  const content = (
    <View style={[styles.content, !scroll && styles.fill]}>
      {(title || subtitle) && <View style={styles.headingGroup}>
        {title && <Label variant="title">{title}</Label>}
        {subtitle && <Label variant="muted">{subtitle}</Label>}
      </View>}
      {children}
    </View>
  );
  return scroll ? (
    <ScrollView style={[styles.fill, { backgroundColor: colors.background }]} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'} keyboardDismissMode="on-drag"
      contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.scrollContent}>
      {content}
    </ScrollView>
  ) : <View style={[styles.fill, { backgroundColor: colors.background }]}>{content}</View>;
}

export function Waiting({ label = 'Loading L2…' }: { label?: string }) {
  const colors = useColors();
  return (
    <View style={[styles.waiting, { backgroundColor: colors.background }]} accessibilityRole="progressbar">
      <ActivityIndicator color={colors.accent} />
      <Label variant="muted">{label}</Label>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 760, padding: 20, gap: 16 },
  headingGroup: { gap: 4 },
  text: { fontFamily: 'Inter-Regular' },
  title: { fontFamily: 'Inter-SemiBold', fontSize: 30, lineHeight: 38, letterSpacing: -0.6 },
  heading: { fontFamily: 'Inter-SemiBold', fontSize: 19, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 23 },
  muted: { fontSize: 14, lineHeight: 21 },
  caption: { fontSize: 13, lineHeight: 18 },
  button: { minHeight: 46, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  iconLabel: { flexDirection: 'row', gap: 8 },
  buttonLabel: { fontFamily: 'Inter-SemiBold', fontSize: 14, textAlign: 'center' },
  iconButton: { width: uiLayout.iconTarget, height: uiLayout.iconTarget, borderRadius: uiLayout.iconTarget / 2,
    alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  raisedCard: { borderRadius: uiLayout.cardRadius, boxShadow: '0 1px 3px #0d10131a, 0 1px 2px #0d101312' },
  field: { gap: 6 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, fontSize: 16 },
  waiting: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 24 },
});
