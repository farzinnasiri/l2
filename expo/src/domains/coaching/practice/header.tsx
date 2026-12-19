import { ChevronLeft, Clock3, Flag } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import { CircleButton, Label, useColors } from '@/components/ui';
import { SessionHeader } from '../structured-ui';

export type PracticeFinish = { label: string; disabled: boolean; busy?: boolean; emphasized?: boolean; onPress: () => void };

export function PracticeHeader({ title, detail, gain, onHome, onHistory, accessory, finish, onOpen, openLabel, ink: over }: {
  title: string;
  detail: string;
  gain?: string;
  onHome: () => void;
  onHistory?: () => void;
  accessory?: ReactNode;
  finish?: PracticeFinish;
  onOpen?: () => void;
  openLabel?: string;
  ink?: string;
}) {
  const colors = useColors();
  if (Platform.OS === 'web') return <SessionHeader title={title} detail={gain ? `${detail} ${gain}` : detail} onOpen={onOpen} openLabel={openLabel} finish={finish}>
    {accessory}
  </SessionHeader>;
  const ink = finish?.emphasized ? colors.accent : over ?? colors.text;
  return <View style={styles.header}>
    <CircleButton label="Back to Today" icon={ChevronLeft} onPress={onHome} ink={over} />
    <Pressable style={({ pressed }) => [styles.heading, { opacity: onOpen && pressed ? 0.6 : 1 }]} disabled={!onOpen} onPress={onOpen}
      accessible accessibilityRole={onOpen ? 'button' : 'header'} accessibilityLabel={[title, detail, gain, onOpen && openLabel].filter(Boolean).join('. ')}>
      <Label numberOfLines={1} color={over} style={styles.strong}>{title}</Label>
      <Label variant="caption" numberOfLines={1} color={over && over + 'c7'}>
        {detail}{gain ? <Label variant="caption" color={colors.success} style={styles.strong}>{`  ${gain}`}</Label> : null}
      </Label>
    </Pressable>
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
