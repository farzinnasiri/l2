import { useRouter } from 'expo-router';
import { ChevronDown, ChevronsUpDown } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LANGUAGES, LANGUAGE_CODES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { ActionMenu } from '@/components/action-menu';
import { Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { control, radius, space, type } from '@/theme/tokens';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from './language-setup-return';

/**
 * Switches the active Learning Profile. In headers it is a round flag button
 * that matches the other header controls; in forms (`appearance="field"`) it
 * looks like a picker. Both open the platform menu.
 */
export function LanguageProfileSwitcher({ style, appearance, onSelect, disabled }: {
  /** Kept for callers that positioned the old popover. Menus position themselves. */
  align?: 'start' | 'end';
  style?: StyleProp<ViewStyle>;
  /** `sidebar` is a row in the desktop sidebar; `rail` is its collapsed, flag-only form. */
  appearance?: 'field' | 'sidebar' | 'rail';
  onSelect?: (language: LanguageCode) => void;
  disabled?: boolean;
}) {
  const p = useColors();
  const router = useRouter();
  const play = useInteractionSound();
  const { profile, profiles, loading, setLearningLanguage } = useL2();
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!error) return;
    const timeout = setTimeout(() => setError(false), 4000);
    return () => clearTimeout(timeout);
  }, [error]);
  if (!profile) return null;
  const current = profile.learningLanguage;
  const language = LANGUAGES[current];
  const field = appearance === 'field';

  function choose(next: LanguageCode) {
    if (next === current || changing) return;
    if (onSelect) {
      onSelect(next);
      return;
    }
    setChanging(true);
    setError(false);
    rememberLanguageSetupReturn(current);
    void setLearningLanguage(next).then(result => {
      if (!result) throw new Error('Learning Profile unavailable');
      if (result.setupStatus !== 'completed') {
        router.push({ pathname: '/onboarding', params: { returnTo: current } });
      } else clearLanguageSetupReturn();
    }).catch(() => {
      clearLanguageSetupReturn();
      play('notification.error');
      setError(true);
    }).finally(() => setChanging(false));
  }

  return <View style={style}>
    <ActionMenu title="Learning profiles" label={`Switch language. Current language: ${language.label}`}
      disabled={loading || changing || disabled} opensUp={appearance === 'sidebar' || appearance === 'rail'}
      items={LANGUAGE_CODES.map(code => {
        const option = profiles.find(item => item.learningLanguage === code);
        const setUp = code !== current && option?.setupStatus !== 'completed';
        return { id: code, title: `${LANGUAGES[code].flag}  ${LANGUAGES[code].label}${setUp ? ' · Set up' : ''}`, checked: code === current };
      })}
      onSelect={id => choose(id as LanguageCode)}>
      {appearance === 'sidebar' ? <View style={styles.sidebar}>
        <View style={styles.sidebarFlag}><Label style={styles.flag}>{language.flag}</Label></View>
        <Label numberOfLines={1} style={styles.sidebarLabel}>{language.label}</Label>
        <ChevronsUpDown size={16} color={p.muted} aria-hidden />
      </View> : appearance === 'rail' ? <View style={styles.rail}>
        <Label style={styles.flag}>{language.flag}</Label>
      </View> : field ? <View style={[styles.field, { backgroundColor: p.background, borderColor: p.border }]}>
        <Label style={styles.flag}>{language.flag}</Label>
        <Label numberOfLines={1} style={styles.fieldLabel}>{language.label}</Label>
        <ChevronDown size={16} color={p.muted} />
      </View> : <View style={[styles.round, { borderColor: p.border, backgroundColor: p.card }]}>
        <Label style={styles.flag}>{language.flag}</Label>
      </View>}
    </ActionMenu>
    {error && <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite" style={[styles.error, field && styles.fieldError]}>
      Couldn’t switch. Try again.
    </Label>}
  </View>;
}

const styles = StyleSheet.create({
  round: { width: control.icon, height: control.icon, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  field: { minHeight: control.min, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md, gap: space.sm,
    flexDirection: 'row', alignItems: 'center' },
  fieldLabel: { ...type.body, flex: 1 },
  sidebar: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, borderRadius: radius.md },
  sidebarFlag: { width: 20, alignItems: 'center' },
  sidebarLabel: { ...type.label, fontSize: 14, flex: 1 },
  rail: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  flag: { fontSize: 20, lineHeight: 26 },
  error: { position: 'absolute', top: control.icon + space.xs, right: 0, width: 180, textAlign: 'right' },
  fieldError: { position: 'relative', top: 0, width: undefined, textAlign: 'left', marginTop: space.xs },
});
