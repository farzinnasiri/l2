import { Image } from 'expo-image';
import { Plus } from 'lucide-react-native';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dockHeight, uiLayout } from '@/theme/layout';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { Label, useColors } from './ui';
import { LanguageGlyphs } from './language-glyphs';

const mark = require('../../../public/brand/l2-face-smile-transparent.svg');

export const collectionScrollClearance = dockHeight + uiLayout.dockBottomWide + 24;

export function CollectionPaper({ glyphs = true }: { glyphs?: boolean }) {
  const p = useColors();
  return <>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      backgroundColor: p.background,
      backgroundImage: `linear-gradient(to bottom, ${p.accentSurface}, ${p.background} 544px)`,
    } as ViewStyle]} />
    {glyphs && <LanguageGlyphs />}
  </>;
}

export function CollectionHeader({ title, subtitle, showMark = Boolean(subtitle) }: {
  title: string; subtitle?: string; showMark?: boolean;
}) {
  const p = useColors();
  return <View style={[styles.header, { borderColor: p.border, backgroundColor: p.background + 'd9' }]}>
    <View style={styles.bar}>
      {showMark && <Image source={mark} style={styles.mark} alt="" accessible={false} />}
      <View style={styles.titles}>
        <Label variant="title" style={styles.title}>{title}</Label>
        {subtitle && <Label variant="caption" style={styles.subtitle}>{subtitle}</Label>}
      </View>
      <LanguageProfileSwitcher />
    </View>
  </View>;
}

export function CollectionAddButton({ label, onPress, right = 16, bottom = 112, iconSize = 24 }: {
  label: string; onPress: () => void; right?: number; bottom?: number; iconSize?: number;
}) {
  const p = useColors();
  const insets = useSafeAreaInsets();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.add, { right, bottom: bottom + insets.bottom,
      backgroundColor: p.accent, opacity: pressed ? 0.82 : 1 }]}>
    <Plus size={iconSize} color={p.onAccent} />
  </Pressable>;
}

const styles = StyleSheet.create({
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { minHeight: 64, paddingHorizontal: uiLayout.mobileGutter, paddingVertical: 12, gap: 12, width: '100%', maxWidth: uiLayout.collectionWidth,
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center' },
  titles: { flex: 1 },
  title: { fontFamily: 'Inter-Bold', fontSize: 24, lineHeight: 32, letterSpacing: -0.5 },
  subtitle: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-SemiBold' },
  mark: { width: 40, height: 40 },
  add: { position: 'absolute', width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 20px #10182728' },
});
