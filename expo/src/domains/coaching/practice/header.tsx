import { ChevronLeft, Clock3, Flag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CircleButton, Label, useColors } from '@/components/ui';
import { SessionHeader } from '../structured-ui';

export type PracticeFinish = { label: string; disabled: boolean; busy?: boolean; emphasized?: boolean; onPress: () => void };

/**
 * The header of every practice: back, the title with one progress line, and Finish.
 * The right side always holds Finish while the practice runs, so the title never moves; history lives in How L2 helps.
 */
export function PracticeHeader({ title, detail, onHome, onHistory, accessory, finish, onOpen, openLabel }: {
  title: string;
  /** One line of progress, such as "4 of about 10 replies" or "Step 2 of 4 · Practise". */
  detail: string;
  onHome: () => void;
  onHistory?: () => void;
  /** Shown before Finish, such as Scene's picture lens or Roleplay's pace ring. */
  accessory?: ReactNode;
  finish?: PracticeFinish;
  /** On the web, the title opens the situation, such as the full picture. */
  onOpen?: () => void;
  openLabel?: string;
}) {
  const colors = useColors();
  if (Platform.OS === 'web') return <SessionHeader title={title} detail={detail} onOpen={onOpen} openLabel={openLabel} finish={finish}>
    {accessory}
  </SessionHeader>;
  const ink = finish?.emphasized ? colors.accent : colors.text;
  return <View style={styles.header}>
    <CircleButton label="Back to Today" icon={ChevronLeft} onPress={onHome} />
    <View style={styles.heading} accessible accessibilityRole="header" accessibilityLabel={`${title}. ${detail}`}>
      <Label numberOfLines={1} style={styles.strong}>{title}</Label>
      <Label variant="caption" numberOfLines={1}>{detail}</Label>
    </View>
    {accessory}
    {finish ? <Pressable accessibilityRole="button" accessibilityLabel={finish.label}
      accessibilityState={{ disabled: finish.disabled, busy: finish.busy }} disabled={finish.disabled} onPress={finish.onPress}
      style={({ pressed }) => [styles.finish, {
        backgroundColor: finish.emphasized ? colors.accentSoft : 'transparent',
        opacity: finish.disabled && !finish.busy ? 0.45 : pressed ? 0.7 : 1,
      }]}>
      {finish.busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Flag size={16} color={ink} />}
      <Label color={ink} style={styles.label}>Finish</Label>
    </Pressable> : onHistory && <CircleButton label="Session history" icon={Clock3} onPress={onHistory} />}
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8, minHeight: 56 },
  heading: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  finish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 22 },
  strong: { fontFamily: 'Inter-SemiBold' },
  label: { fontFamily: 'Inter-SemiBold', fontSize: 14, flexShrink: 1 },
});
