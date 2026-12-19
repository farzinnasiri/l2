import { useMutation } from 'convex/react';
import { Check, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, PressableScale, useColors } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { TERM_STATUSES, termStatusColor } from '@/domains/vocabulary/level-progress-ring';
import { haptic } from '@/platform/haptics';
import { MODE_IDENTITY, modeColors, ZONE_GOLD } from '@/theme/modes';
import { enter } from '@/theme/motion';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { BatteryGlyph } from './battery-glyph';
import type { ZoneView } from './use-zone-session';
import { LevelRing } from './zone-thread';

export function ZoneEnding({ view, learningProfileId, language, onLeave, onMore }: {
  view: ZoneView; learningProfileId: Id<'learningProfiles'>; language: LanguageCode; onLeave: () => void; onMore: () => void;
}) {
  const colors = useColors();
  const { wide } = useLayoutClass();
  const { farewell, battery, levelUps, newPhrase } = view;
  const gained = battery ? battery.now - battery.before : 0;
  const today = battery ? battery.now - battery.morning : 0;
  const gold = modeColors(MODE_IDENTITY.zone, colors.dark);
  const { top } = useSafeAreaInsets();
  return <View style={[styles.fill, { paddingTop: top }]}>
    <ScrollView style={styles.fill} contentContainerStyle={[styles.content, wide && styles.wide]} showsVerticalScrollIndicator={false}>
      <Animated.View entering={enter.rise} style={styles.hello}>
        <CoachFace size={84} expression="happy" />
        <Label variant="title" accessibilityLanguage={language} style={styles.title}>{farewell.title}</Label>
      </Animated.View>
      {battery && <View accessible accessibilityLabel={`Language Battery, ${battery.now} percent. ${change(gained, today, battery.fullToday)}`}
        style={[styles.card, { backgroundColor: gold.surface }]}>
        <View style={styles.batteryRow}>
          <View style={styles.copy}>
            <Text style={[styles.percent, { color: colors.text }]}>{battery.now}%</Text>
            <Label variant="muted">Language Battery</Label>
          </View>
          <BatteryGlyph level={battery.now} size={34} color={colors.text} fill={ZONE_GOLD.fill} />
        </View>
        <Label style={styles.strong}>{change(gained, today, battery.fullToday)}</Label>
      </View>}
      {levelUps.length > 0 && <View style={[styles.card, styles.levels, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {levelUps.map(levelUp => <View key={levelUp.term} style={styles.level} accessible
          accessibilityLabel={`${levelUp.term} moved up from ${TERM_STATUSES[levelUp.from]} to ${TERM_STATUSES[levelUp.to]}`}>
          <LevelRing levelUp={levelUp} size={32} />
          <View style={styles.copy}>
            <Label accessibilityLanguage={language} style={styles.strong}>{levelUp.term}</Label>
            <Label variant="caption">{TERM_STATUSES[levelUp.from]} → <Text style={[styles.strong, { color: termStatusColor(levelUp.to, colors) }]}>{TERM_STATUSES[levelUp.to]}</Text></Label>
          </View>
        </View>)}
      </View>}
      {newPhrase && <SavePhrase phrase={newPhrase} learningProfileId={learningProfileId} language={language} />}
    </ScrollView>
    <View style={[styles.dock, wide && styles.wide]}>
      <Button label={farewell.leave} onPress={onLeave} style={styles.leave} />
      <Button label="One more" variant="ghost" onPress={onMore} />
    </View>
  </View>;
}

function change(gained: number, today: number, fullToday: boolean) {
  if (gained <= 0 && fullToday) return `Today already added ${today}, as much as one day can`;
  if (gained <= 0) return today > 0 ? `Up ${today} earlier today` : 'A few more answers would charge it';
  return today > gained ? `Up ${gained} just now, ${today} today` : `Up ${gained} just now`;
}

function SavePhrase({ phrase, learningProfileId, language }: {
  phrase: NonNullable<ZoneView['newPhrase']>; learningProfileId: Id<'learningProfiles'>; language: LanguageCode;
}) {
  const colors = useColors();
  const save = useMutation(api.domains.vocabulary.interface.addOrAppendMeaning);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  async function keep() {
    setState('saving');
    haptic('light');
    try {
      await save({
        learningProfileId, term: phrase.text,
        meaning: { translation: phrase.translation, examples: [phrase.example] },
      });
      haptic('success');
      setState('saved');
    } catch {
      setState('failed');
    }
  }
  const done = state === 'saved';
  return <View style={[styles.card, styles.save, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <View style={styles.copy}>
      <Label accessibilityLanguage={language} style={styles.strong}>{phrase.text}</Label>
      <Label variant="caption" color={state === 'failed' ? colors.danger : undefined} accessibilityLiveRegion="polite">
        {state === 'failed' ? 'That didn’t save. Try again.' : phrase.translation}
      </Label>
    </View>
    <PressableScale accessibilityRole="button" accessibilityLabel={done ? 'Saved to your Library' : `Save ${phrase.text} to your Library`}
      accessibilityState={{ disabled: done || state === 'saving', busy: state === 'saving' }} disabled={done || state === 'saving'} onPress={() => void keep()}
      contentStyle={[styles.saveButton, { backgroundColor: done ? colors.successSoft : colors.accentSoft }]}>
      {state === 'saving' ? <ActivityIndicator size="small" color={colors.accent} />
        : done ? <Check size={16} color={colors.onSuccessSoft} /> : <Plus size={16} color={colors.onAccentSoft} />}
      <Label color={done ? colors.onSuccessSoft : colors.onAccentSoft} style={styles.strong}>{done ? 'Saved' : 'Save'}</Label>
    </PressableScale>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xl },
  wide: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  hello: { alignItems: 'center', gap: space.xs, marginBottom: space.md },
  title: { marginTop: space.md, textAlign: 'center' },
  card: { borderRadius: radius.sheet, padding: space.lg + 2, gap: space.sm },
  batteryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  percent: { fontFamily: 'Inter-Bold', fontSize: 44, lineHeight: 50, letterSpacing: -1.6, fontVariant: ['tabular-nums'] },
  levels: { borderWidth: StyleSheet.hairlineWidth, gap: space.md },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  save: { borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  saveButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, borderRadius: radius.pill },
  copy: { flex: 1, minWidth: 0 },
  strong: { fontFamily: 'Inter-SemiBold' },
  dock: { gap: space.xs, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm },
  leave: { minHeight: 54 },
});
