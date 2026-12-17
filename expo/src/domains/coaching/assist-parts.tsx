import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Label, useColors } from '@/components/ui';
import { GlassChip } from './chip-rail';
import { CoachDictation } from './coach-dictation';

const web = Platform.OS === 'web';
export const webPillTransition = { transition: 'background-color 160ms ease-out, border-color 160ms ease-out' } as ViewStyle;

/** One helper above the composer: a glass capsule on the phone, a pill in the production dock on the web. */
export function AssistButton({ label, shortLabel = label, icon: Icon, active = false, warning = false, recommended = false, busy = false, disabled = false,
  textOnly = false, accessibilityLabel = label, motionStyle, onPress }: {
  label: string;
  /** Used where the row has to fit a phone-sized window. */
  shortLabel?: string;
  icon: LucideIcon;
  active?: boolean;
  warning?: boolean;
  recommended?: boolean;
  busy?: boolean;
  disabled?: boolean;
  /** Drops the icon in a phone-sized browser window, so a row of four stays on one line. */
  textOnly?: boolean;
  accessibilityLabel?: string;
  motionStyle?: ComponentProps<typeof Animated.View>['style'];
  onPress: () => void;
}) {
  const colors = useColors();
  const reduced = useReducedMotion();
  const wide = useWindowDimensions().width >= 640;
  const visible = wide ? label : shortLabel;
  if (!web) return <GlassChip label={visible} icon={Icon} active={active} warning={warning} busy={busy} disabled={disabled} expanded={active}
    onPress={onPress} accessibilityLabel={accessibilityLabel} />;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ expanded: active, disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.target, { opacity: disabled ? 0.48 : pressed ? 0.78 : 1 }]}>
    {({ hovered }: { pressed: boolean; hovered?: boolean }) => {
      const highlight = !!hovered && !disabled;
      const foreground = active ? colors.onAccent : warning ? colors.onWarningSoft : recommended ? colors.accent : highlight ? colors.text : colors.muted;
      return <Animated.View style={[styles.action, wide && styles.actionWide, motionStyle, !reduced && webPillTransition, {
        backgroundColor: active ? colors.accent : warning ? colors.warningSoft : recommended ? colors.accentSoft : highlight ? colors.mutedSurface : colors.background + 'bf',
        borderColor: active ? colors.accent : warning ? colors.warning + 'b3' : recommended ? colors.accent + (highlight ? '66' : '4d')
          : highlight ? colors.accent + '40' : colors.border + 'bf',
      }]}>
        {busy ? <ActivityIndicator size="small" color={foreground} /> : (wide || !textOnly) && <Icon size={14} color={foreground} />}
        <Label variant="caption" color={foreground} style={[styles.actionLabel, wide && styles.actionLabelWide]}>{visible}</Label>
      </Animated.View>;
    }}
  </Pressable>;
}

const MAX_MEANING_LENGTH = 2000;

/** Where a learner says, in any language, what they want to express. */
export function MeaningInput({ prompt, value, onChange, onSubmit, canSubmit, disabled, onDictating, submitLabel, maxLength = MAX_MEANING_LENGTH }: {
  prompt: string;
  value: string;
  onChange: (next: string | ((current: string) => string)) => void;
  onSubmit: () => void;
  canSubmit: boolean;
  disabled: boolean;
  onDictating?: (active: boolean) => void;
  submitLabel?: string;
  maxLength?: number;
}) {
  const colors = useColors();
  const [dictating, setDictating] = useState(false);
  const [micError, setMicError] = useState('');
  const ready = canSubmit && !dictating;
  return <>
    <View style={[styles.meaningRow, { backgroundColor: colors.background, borderColor: colors.border + 'bf' }]}>
      <TextInput accessibilityLabel={prompt} placeholder={dictating ? 'Listening…' : prompt}
        placeholderTextColor={colors.muted + '99'} multiline numberOfLines={1} value={value} editable={!disabled && !dictating} onChangeText={onChange}
        maxLength={maxLength} submitBehavior={web ? 'newline' : 'submit'}
        onSubmitEditing={() => { if (ready) onSubmit(); }}
        onKeyPress={event => {
          const key = event.nativeEvent as typeof event.nativeEvent & { shiftKey?: boolean; isComposing?: boolean; keyCode?: number };
          if (!web || key.key !== 'Enter' || key.shiftKey || key.isComposing || key.keyCode === 229) return;
          event.preventDefault();
          if (ready) onSubmit();
        }}
        style={[styles.meaningInput, { color: colors.text }, web && webMeaningInput]} />
      <CoachDictation compact label="Explain by voice" disabled={disabled} onError={setMicError}
        onBusy={active => { setDictating(active); onDictating?.(active); }}
        onText={text => onChange(current => [current.trimEnd(), text].filter(Boolean).join(' ').slice(0, maxLength))} />
      <Pressable accessibilityRole="button" accessibilityLabel={submitLabel ?? 'Help me say this'} disabled={!ready} onPress={onSubmit}
        style={({ pressed }) => [styles.submit, submitLabel ? styles.namedSubmit : null, { backgroundColor: colors.accent, opacity: !ready ? .35 : pressed ? .78 : 1 }]}>
        {submitLabel ? <Label color={colors.onAccent}>{submitLabel}</Label> : <ArrowRight size={16} color={colors.onAccent} />}
      </Pressable>
    </View>
    {micError ? <Label variant="caption" color={colors.danger}>{micError}</Label> : null}
  </>;
}

const webMeaningInput = { outlineWidth: 0, resize: 'none' } as TextStyle;
const styles = StyleSheet.create({
  target: { justifyContent: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, borderRadius: 20, borderWidth: 1, paddingHorizontal: 10 },
  actionWide: { height: 40, paddingHorizontal: 12 },
  actionLabel: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  actionLabelWide: { fontSize: 12 },
  meaningRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, padding: 6, borderRadius: 16, borderWidth: 1, boxShadow: '0 1px 2px #0000001a' },
  meaningInput: { flex: 1, minWidth: 0, minHeight: 40, maxHeight: 96, paddingHorizontal: 10, paddingVertical: 8,
    fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 20, textAlignVertical: 'top' },
  submit: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  namedSubmit: { width: 'auto', minHeight: 44, height: 'auto', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 22 },
});
