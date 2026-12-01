import { useFocusEffect, useRouter } from 'expo-router';
import { Check, ChevronDown } from 'lucide-react-native';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LANGUAGES, LANGUAGE_CODES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { useL2 } from '@/shell/l2-provider';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from './language-setup-return';

export function LanguageProfileSwitcher({ showLabel, align = 'end', style, appearance, onSelect, disabled }: {
  showLabel?: boolean;
  align?: Extract<SheetAnchor['align'], 'start' | 'end'>;
  style?: StyleProp<ViewStyle>;
  appearance?: 'field';
  onSelect?: (language: LanguageCode) => void;
  disabled?: boolean;
}) {
  const p = useColors();
  const router = useRouter();
  const { profile, profiles, loading, setLearningLanguage } = useL2();
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const selected = useRef<LanguageCode | null>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState(false);
  useFocusEffect(useCallback(() => () => setOpen(false), []));
  if (!profile) return null;
  const current = profile.learningLanguage;
  const language = LANGUAGES[current];
  const field = appearance === 'field';
  const unavailable = loading || changing || disabled;

  function settleSelection() {
    const next = selected.current;
    selected.current = null;
    if (!next || next === current || changing) return;
    if (onSelect) {
      onSelect(next);
      return;
    }
    setChanging(true);
    rememberLanguageSetupReturn(current);
    void setLearningLanguage(next).then(result => {
      if (!result) throw new Error('Learning Profile unavailable');
      if (result.setupStatus !== 'completed') {
        router.push({ pathname: '/onboarding', params: { returnTo: current } });
      } else clearLanguageSetupReturn();
    }).catch(() => {
      clearLanguageSetupReturn();
      setError(true);
      setOpen(true);
    }).finally(() => setChanging(false));
  }

  return <>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel={`Switch language. Current language: ${language.label}`}
      aria-haspopup="dialog" accessibilityState={{ expanded: open, disabled: unavailable }}
      disabled={unavailable} onPress={() => {
        setError(false);
        trigger.current?.measureInWindow((x, y, width, height) => {
          setAnchor({ x, y, width, height, align });
          setOpen(true);
        });
      }} style={[styles.trigger, field && [styles.field, { backgroundColor: p.background }], style]}>
      <Label style={field ? styles.optionFlag : styles.flag}>{language.flag}</Label>
      {(showLabel || field) && <Label numberOfLines={1} style={field ? styles.fieldLabel : styles.language}>{language.label}</Label>}
      {field && <ChevronDown size={16} color={p.muted} />}
    </Pressable>
    <Sheet title="Learning profiles" open={open} onClose={() => setOpen(false)} onClosed={settleSelection}
      anchor={anchor} anchorWidth={field ? anchor?.width : align === 'start' ? 290 : 232} compact={field} bodyStyle={styles.body}>
      {LANGUAGE_CODES.map(code => {
        const option = profiles.find(item => item.learningLanguage === code);
        const active = code === current;
        return <Pressable key={code} accessibilityRole="button" accessibilityState={{ selected: active }}
          onPress={() => { selected.current = code; setOpen(false); }}
          style={({ pressed }) => [styles.option, { backgroundColor: pressed ? p.mutedSurface : undefined }]}>
          <Label style={styles.optionFlag}>{LANGUAGES[code].flag}</Label>
          <View style={styles.optionName}><Label>{LANGUAGES[code].label}</Label></View>
          {active ? <Check size={16} color={p.accent} /> : option?.setupStatus !== 'completed' && <Label variant="caption">Set up</Label>}
        </Pressable>;
      })}
      {error && <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite">Could not switch Learning Language. Try again.</Label>}
    </Sheet>
  </>;
}

const styles = StyleSheet.create({
  trigger: { minWidth: 44, minHeight: 44, borderRadius: 22, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center' },
  field: { minHeight: 36, borderRadius: 8, paddingHorizontal: 12, gap: 8, boxShadow: '0 1px 2px #0d10131a' },
  fieldLabel: { flex: 1, fontSize: 14, lineHeight: 20 },
  flag: { fontSize: 18, lineHeight: 26 },
  language: { fontFamily: 'Inter-SemiBold', fontSize: 12, lineHeight: 16, flexShrink: 1 },
  body: { paddingHorizontal: 8, paddingTop: 0, gap: 0 },
  option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, borderRadius: 10 },
  optionFlag: { fontSize: 16 },
  optionName: { flex: 1 },
});
