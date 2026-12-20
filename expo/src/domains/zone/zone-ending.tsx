import { useMutation } from 'convex/react';
import { Check, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, Label, PressableScale, useColors } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { TERM_STATUSES, termStatusColor } from '@/domains/vocabulary/level-progress-ring';
import { haptic } from '@/platform/haptics';
import { MODE_IDENTITY, modeColors } from '@/theme/modes';
import { enter } from '@/theme/motion';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { EnergyBar } from './energy-bar';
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
  const reduced = useReducedMotion();
  return <View style={[styles.fill, { paddingTop: top }]}>
    <ScrollView style={styles.fill} contentContainerStyle={[styles.content, wide && styles.wide]} showsVerticalScrollIndicator={false}>
      <Animated.View entering={reduced ? enter.fade : ZoomIn.springify().damping(11).stiffness(160)} style={styles.hello}>
        <CoachFace size={132} expression={gained > 0 ? 'excited' : 'happy'} />
        <Label variant="title" accessibilityLanguage={language} style={styles.title}>{farewell.title}</Label>
      </Animated.View>
      {battery && <Charge before={battery.before} now={battery.now} line={change(gained, today, battery.fullToday)} surface={gold.surface} />}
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
  if (gained <= 0 && fullToday) return `Fully charged for today. You added ${today}%, as much as one day can`;
  if (gained <= 0) return today > 0 ? `You charged it ${today}% earlier today` : 'A few more answers would charge it';
  return today > gained ? `You charged it ${gained}% just now, ${today}% today` : `You charged it ${gained}% just now`;
}

const FILL_MS = 1300;

function useCountUp(from: number, to: number) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(reduced ? to : from);
  useEffect(() => {
    if (reduced || from === to) { setValue(to); return; }
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / FILL_MS);
      setValue(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    const wait = setTimeout(() => { frame = requestAnimationFrame(tick); }, 350);
    return () => { clearTimeout(wait); cancelAnimationFrame(frame); };
  }, [from, to, reduced]);
  return value;
}

function Charge({ before, now, line, surface }: { before: number; now: number; line: string; surface: string }) {
  const colors = useColors();
  const shown = useCountUp(before, now);
  const [filled, setFilled] = useState(false);
  const gained = now - before;
  const [start, setStart] = useState(before);
  useEffect(() => {
    const wait = setTimeout(() => setStart(now), 350);
    const done = setTimeout(() => { setFilled(true); if (now > before) haptic('success'); }, 350 + FILL_MS);
    return () => { clearTimeout(wait); clearTimeout(done); };
  }, [before, now]);
  return <View accessible accessibilityLabel={`Language Battery, ${now} percent. ${line}`} style={[styles.card, { backgroundColor: surface }]}>
    <View style={styles.batteryRow}>
      <Text style={[styles.percent, { color: colors.text }]}>{shown}%</Text>
      {gained > 0 && filled && <Animated.View entering={ZoomIn.springify().damping(9).stiffness(220)} style={[styles.chip, { backgroundColor: colors.successSoft }]}>
        <Text style={[styles.gain, { color: colors.onSuccessSoft }]}>+{gained}%</Text>
      </Animated.View>}
    </View>
    <EnergyBar level={start} from={before} height={18} round={9} track={colors.background + 'b3'} duration={FILL_MS} />
    <Label variant="muted">Language Battery</Label>
    <Label style={styles.strong}>{line}</Label>
  </View>;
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
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  gain: { fontFamily: 'Inter-Bold', fontSize: 18, lineHeight: 22, fontVariant: ['tabular-nums'] },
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
