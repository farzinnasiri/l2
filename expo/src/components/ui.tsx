import { useState, type ComponentRef, type ComponentType, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type PressableProps, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { SoundRole } from '@/platform/sensory/sound-roles';
import { useColors } from '@/theme/appearance';
import { Search, X as CloseGlyph } from 'lucide-react-native';
import { cssEasing, duration } from '@/theme/motion';
import { control, radius, space, type } from '@/theme/tokens';

/** The iPhone app (native) as against the web app, whose layout serves the desktop too. */
const phone = Platform.OS !== 'web';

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
      style={[type[variant], { color: color ?? (variant === 'caption' || variant === 'muted' ? colors.muted : colors.text) }, style]}>
      {children}
    </Text>
  );
}

export function PressableScale({ children, style, contentStyle, disabled, ...props }: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof Pressable>>;
}) {
  const [pressed, setPressed] = useState(false);
  const flat = StyleSheet.flatten(contentStyle) ?? {};
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) (OUTER_KEYS.has(key) ? outer : inner)[key] = value;
  return (
    <Pressable {...props} disabled={disabled} pressRetentionOffset={16} style={[outer as ViewStyle, style]}
      onPressIn={event => { setPressed(true); props.onPressIn?.(event); }}
      onPressOut={event => { setPressed(false); props.onPressOut?.(event); }}>
      <Animated.View style={[pressable, inner as ViewStyle, (outer.flex !== undefined || outer.flexGrow !== undefined) && styles.fill,
        pressed && !disabled && styles.pressed]}>{children}</Animated.View>
    </Pressable>
  );
}

const OUTER_KEYS = new Set(['flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'margin', 'marginTop', 'marginBottom',
  'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical', 'marginStart', 'marginEnd', 'width', 'minWidth', 'maxWidth',
  'position', 'top', 'bottom', 'left', 'right', 'zIndex']);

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
  const ink = primary ? colors.onAccent : variant === 'ghost' ? colors.accent : colors.text;
  const icon = Icon && <Icon size={16} color={ink} />;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled} onPress={() => { if (sound) play(sound); onPress(); }}
      contentStyle={[styles.button, {
        borderColor: variant === 'secondary' && !phone ? colors.border : 'transparent',
        backgroundColor: primary ? colors.accent : variant === 'secondary' ? phone ? roundFill(colors) : colors.card : 'transparent',
        opacity: disabled ? 0.45 : 1,
      }, phone && styles.phoneButton, Icon && styles.iconLabel, style]}>
      {!iconAfter && icon}
      <Text style={[styles.buttonLabel, { color: ink }]}>{label}</Text>
      {iconAfter && icon}
    </PressableScale>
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
    accessibilityState={{ disabled, selected }} disabled={disabled} onPress={onPress} hitSlop={4}
    style={({ pressed }) => [styles.iconButton, {
      backgroundColor: pressed || selected ? p.mutedSurface : 'transparent',
      opacity: disabled ? 0.45 : 1,
    }]}>
    <Icon size={size} color={color ?? (selected ? p.accent : p.muted)} />
  </Pressable>;
}

/**
 * The round chrome button: a small filled circle inside a 44pt target. With no `icon` it closes (X);
 * pages also use it for back, history and new, so every header's controls look alike.
 */
export function CircleButton({ ref, label, onPress, disabled, icon: Icon }: {
  ref?: Ref<ComponentRef<typeof Pressable>>;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: ComponentType<{ size: number; color: string; strokeWidth?: number }>;
}) {
  const p = useColors();
  const Glyph = Icon ?? CloseGlyph;
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} hitSlop={6} style={[styles.closeTarget, { opacity: disabled ? .45 : 1 }]}>
    {({ pressed }) => <View style={[styles.closeCircle, { backgroundColor: roundFill(p, pressed) }]}>
      <Glyph size={17} color={p.text} strokeWidth={2.4} />
    </View>}
  </Pressable>;
}

/** The look of a round control without its own press handling, for the trigger inside a menu. */
export function RoundTrigger({ icon: Icon, accented, children }: {
  icon?: ComponentType<{ size: number; color: string }>; accented?: boolean; children?: ReactNode;
}) {
  const p = useColors();
  return <View style={styles.closeTarget}>
    <View style={[styles.closeCircle, { backgroundColor: accented ? p.accentSoft : roundFill(p) }]}>
      {children ?? (Icon && <Icon size={17} color={accented ? p.accent : p.text} />)}
    </View>
  </View>;
}

/** The one fill every round control uses, so a header's buttons, a listen button and a menu trigger all match. */
export function roundFill(p: { text: string; dark: boolean }, pressed = false) {
  return p.text + (pressed ? '1f' : p.dark ? '17' : '0d');
}

export function HeaderButton({ ref, icon: Icon, label, onPress, disabled, accented, children, expanded }: {
  ref?: Ref<ComponentRef<typeof Pressable>>;
  icon?: ComponentType<{ size: number; color: string }>;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accented?: boolean;
  expanded?: boolean;
  children?: ReactNode;
}) {
  const p = useColors();
  // Looks exactly like CircleButton; it also takes children (a flag, an avatar) and an accent.
  return <Pressable ref={ref} accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled, expanded }} onPress={onPress} hitSlop={6} style={[styles.closeTarget, { opacity: disabled ? 0.45 : 1 }]}>
    {({ pressed }) => <View style={[styles.closeCircle, { backgroundColor: accented ? p.accentSoft : roundFill(p, pressed) }]}>
      {children ?? (Icon && <Icon size={17} color={accented ? p.accent : p.text} />)}
    </View>}
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <Label variant="caption">{label}</Label>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} {...props}
        style={[type.body, styles.input, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }, props.style]} />
    </View>
  );
}

/** A search box as iOS draws it: a quiet filled capsule with a magnifier, cleared with the system's own button on iPhone. */
export function SearchField({ ref, value, onChangeText, placeholder, ...props }: Omit<TextInputProps, 'style'> & {
  ref?: Ref<ComponentRef<typeof TextInput>>; value: string; onChangeText: (text: string) => void; placeholder: string;
}) {
  const p = useColors();
  return <View style={[styles.search, { backgroundColor: p.text + (p.dark ? '1f' : '0d') }]}>
    <Search size={17} color={p.muted} />
    <TextInput ref={ref} accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={p.muted}
      value={value} onChangeText={onChangeText} autoCapitalize="none" autoCorrect={false} returnKeyType="search"
      clearButtonMode="while-editing" {...props}
      style={[type.body, styles.searchInput, { color: p.text }, Platform.OS === 'web' && { outlineWidth: 0 }]} />
    {!!value && Platform.OS !== 'ios' && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={6}
      onPress={() => onChangeText('')}>
      <CloseGlyph size={16} color={p.muted} />
    </Pressable>}
  </View>;
}

/** One choice in a row of filters. A filter narrows what's shown; it never starts an action. */
export function FilterChip({ label, selected, onPress, disabled }: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  const p = useColors();
  const play = useInteractionSound();
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled}
    onPress={() => { if (selected) return; play('interaction.toggle'); onPress(); }}
    style={({ pressed }) => [styles.chip, {
      backgroundColor: selected ? p.text : phone ? roundFill(p, pressed) : p.card,
      borderColor: selected ? p.text : phone ? 'transparent' : p.border,
      opacity: disabled ? .45 : pressed && !phone ? .78 : 1,
    }]}>
    <Label variant="caption" color={selected ? p.background : p.text} style={styles.chipLabel}>{label}</Label>
  </Pressable>;
}

export function Card({ children, style, variant = 'plain' }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'plain' | 'raised' | 'quiet' | 'elevated';
}) {
  const colors = useColors();
  return <View style={[styles.card, {
    backgroundColor: variant === 'quiet' ? colors.accentSurface : colors.card,
    borderColor: colors.border,
  }, variant === 'raised' && styles.raisedCard, variant === 'elevated' && {
    borderRadius: radius.xl,
    borderWidth: colors.dark ? 1 : 0,
    boxShadow: colors.dark ? '0 10px 35px #00000033' : '0 10px 35px #1118270d, 0 1px 3px #11182708',
    padding: space.xl,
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
      {!!(title || subtitle) && <View style={styles.headingGroup}>
        {!!title && <Label variant="title">{title}</Label>}
        {!!subtitle && <Label variant="muted">{subtitle}</Label>}
      </View>}
      {children}
    </View>
  );
  return scroll ? (
    <ScrollView style={[styles.fill, { backgroundColor: colors.background }]} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'} keyboardDismissMode="interactive"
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

const pressable = {
  transform: [{ scale: 1 }],
  transitionProperty: 'transform',
  transitionDuration: duration.press,
  transitionTimingFunction: cssEasing.out,
} as ViewStyle;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  content: { alignSelf: 'center', width: '100%', maxWidth: 760, padding: space.lg + space.xs, gap: space.lg },
  headingGroup: { gap: space.xs },
  pressed: { transform: [{ scale: 0.97 }] },
  // On iPhone buttons are capsules, and a secondary one is a quiet fill instead of an outline, as in iOS.
  phoneButton: { minHeight: 50, borderRadius: radius.pill, paddingHorizontal: space.xl },
  button: { minHeight: control.min + 2, paddingHorizontal: space.lg, paddingVertical: 10, borderWidth: 1, borderRadius: radius.md,
    justifyContent: 'center', alignItems: 'center' },
  iconLabel: { flexDirection: 'row', gap: space.sm },
  buttonLabel: { ...type.label, fontSize: 15, textAlign: 'center' },
  closeTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  closeCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  iconButton: { width: control.icon, height: control.icon, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1, borderRadius: radius.lg, padding: space.lg, gap: 10 },
  raisedCard: { boxShadow: '0 1px 3px #0d10131a, 0 1px 2px #0d101312' },
  field: { gap: 6 },
  input: { minHeight: control.regular, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md, paddingVertical: 9 },
  search: { minHeight: 38, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 38, paddingVertical: 0 },
  chip: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1 },
  chipLabel: { fontFamily: 'Inter-SemiBold' },
  waiting: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.md, padding: space.xl },
});
