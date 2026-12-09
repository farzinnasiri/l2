import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { uiLayout } from '@/theme/layout';
import { space, type, useLayoutClass } from '@/theme/tokens';
import { Label, useColors } from './ui';
import { LanguageGlyphs } from './language-glyphs';

export function CollectionPaper({ glyphs = true }: { glyphs?: boolean }) {
  const p = useColors();
  // iPhone keeps one flat background from the status bar down; the tinted wash and drifting glyphs are web-only.
  if (Platform.OS !== 'web') return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: p.background }]} />;
  const gradient = `linear-gradient(to bottom, ${p.accentSurface}, ${p.background} 544px)`;
  return <>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      backgroundColor: p.background,
      backgroundImage: gradient, experimental_backgroundImage: gradient,
    } as ViewStyle]} />
    {glyphs && <LanguageGlyphs />}
  </>;
}

export function CollectionHeader({ title, actions, width = uiLayout.collectionWidth - 2 * uiLayout.mobileGutter }: {
  title: string; actions?: ReactNode; width?: number;
}) {
  const { compact } = useLayoutClass();
  return <View style={[styles.bar, { maxWidth: width + 2 * uiLayout.mobileGutter }]}>
    <Label variant="title" style={styles.title}>{title}</Label>
    <View style={styles.actions}>
      {actions}
      {(Platform.OS !== 'web' || compact) && <LanguageProfileSwitcher />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  bar: { minHeight: 64, paddingHorizontal: uiLayout.mobileGutter, paddingTop: Platform.OS === 'web' ? space.md : space.sm, paddingBottom: space.sm, gap: space.md,
    width: '100%', alignSelf: 'center', flexDirection: 'row', alignItems: 'center' },
  title: { ...type.display, flex: 1, ...(Platform.OS === 'web' ? null : { fontSize: 34, lineHeight: 41, letterSpacing: -0.9 }) },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
