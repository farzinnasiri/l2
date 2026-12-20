import { Image } from 'expo-image';
import { ArrowUp, Languages } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { ImageViewer } from '@/components/image-viewer';
import { SelectableCoachText } from '@/domains/coaching/coach-message';
import { ProgressRing } from '@/components/progress-ring';
import { Label, useColors } from '@/components/ui';
import { PronunciationButton } from '@/domains/vocabulary/pronunciation-button';
import { TERM_STATUSES, termStatusColor } from '@/domains/vocabulary/level-progress-ring';
import { haptic } from '@/platform/haptics';
import { enter, glide } from '@/theme/motion';
import { space } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import type { ZoneLevelUp } from '@shared/zone/model';
import type { ZoneRow } from './use-zone-session';

type Colors = ReturnType<typeof useColors>;
const theirFill = (colors: Colors) => colors.text + (colors.dark ? '1f' : '0f');

export function ZoneTools({ text, translation, language, open, onToggle, align = 'left' }: {
  text: string; translation?: string; language: LanguageCode; open: boolean; onToggle: () => void; align?: 'left' | 'right';
}) {
  const colors = useColors();
  return <View style={[styles.tools, align === 'right' && styles.toolsMine]}>
    <PronunciationButton text={text} language={language} label="Listen" compact quiet />
    {!!translation && <Pressable accessibilityRole="button" accessibilityLabel={open ? 'Hide translation' : 'Translate'} hitSlop={6}
      accessibilityState={{ expanded: open }} onPress={() => { haptic('selection'); onToggle(); }}
      style={({ pressed }) => [styles.tool, { backgroundColor: pressed ? colors.mutedSurface : 'transparent' }]}>
      <Languages size={16} color={open ? colors.accent : colors.muted} />
    </Pressable>}
  </View>;
}

export function ZoneThread({ rows, language }: { rows: ZoneRow[]; language: LanguageCode }) {
  return <>
    {rows.map((row, index) => {
      const turned = index > 0 && rows[index - 1]!.from !== row.from;
      return <Animated.View key={row.key} entering={enter.rise} layout={glide} style={turned && styles.turnGap}>
        {row.from === 'l2'
          ? row.typing ? <Typing /> : <L2Line row={row} language={language} />
          : <Mine row={row} language={language} />}
      </Animated.View>;
    })}
  </>;
}

function L2Line({ row, language }: { row: ZoneRow; language: LanguageCode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  return <View style={styles.l2}>
    <View style={[styles.bubble, styles.theirs, { backgroundColor: theirFill(colors) }, row.photo && styles.withPhoto]}>
      {row.photo && <Pressable accessibilityRole="imagebutton" accessibilityLabel="Photo from L2. Open it larger."
        onPress={() => { haptic('light'); setViewing(true); }}>
        <Image source={row.photo} contentFit="cover" transition={180} style={styles.photo} />
      </Pressable>}
      {viewing && row.photo && <ImageViewer uri={row.photo} alt="Photo from L2" onClose={() => setViewing(false)} />}
      <View style={row.photo && styles.underPhoto}>
        <SelectableCoachText text={row.text} language={language} selectionContext={{ speaker: 'L2' }}>
          <Text accessibilityLanguage={language} style={[styles.line, { color: colors.text }]}>{row.text}</Text>
        </SelectableCoachText>
        {open && !!row.translation && <Animated.View entering={enter.fade}>
          <Text style={[styles.translation, { color: colors.muted }]}>{row.translation}</Text>
        </Animated.View>}
      </View>
    </View>
    <ZoneTools text={row.text} translation={row.translation} language={language} open={open} onToggle={() => setOpen(value => !value)} />
  </View>;
}

function Mine({ row, language }: { row: ZoneRow; language: LanguageCode }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const { draft } = row;
  if (draft) {
    return <View accessible accessibilityLanguage={language} accessibilityLabel={`Your message: ${draft.before}${draft.filled ?? 'blank'}${draft.after}`}
      style={[styles.bubble, styles.mine, styles.draft, { backgroundColor: colors.accentSurface, borderColor: colors.accent + '66' }]}>
      <Text style={[styles.mineText, { color: colors.text }]}>
        {draft.before}
        {draft.filled ? <Text style={[styles.filled, { color: colors.accent }]}>{draft.filled}</Text>
          : <Text style={{ color: colors.accent, letterSpacing: -1 }}>{draft.cue}</Text>}
        {draft.after}
      </Text>
    </View>;
  }
  const fixed = row.correction && (row.outcome === 'miss' || row.outcome === 'close');
  const ink = fixed ? colors.text : colors.onAccent;
  return <View style={styles.mineGroup}>
    <View accessible accessibilityLanguage={language} accessibilityLabel={`You: ${row.text}`}
      style={[styles.bubble, styles.mine, { backgroundColor: fixed ? colors.mutedSurface : colors.accent }]}>
      <SelectableCoachText text={row.text} language={language} selectionContext={{ speaker: 'Learner' }}>
        <Text style={[styles.mineText, { color: ink }]}>{row.text}</Text>
      </SelectableCoachText>
      {open && !!row.translation && <Animated.View entering={enter.fade}>
        <Text style={[styles.translation, { color: fixed ? colors.muted : colors.onAccent + 'cc' }]}>{row.translation}</Text>
      </Animated.View>}
    </View>
    {fixed && <Animated.View entering={enter.fade} accessible accessibilityLiveRegion="polite" style={styles.correction}
      accessibilityLabel={`Better: ${row.correction}${row.note ? `. ${row.note}` : ''}`}>
      <Text accessibilityLanguage={language} style={[styles.better, { color: colors.text }]}>{row.correction}</Text>
      {!!row.note && <Label variant="caption" style={styles.right}>{row.note}</Label>}
    </Animated.View>}
    {row.levelUp && <LevelUpRow levelUp={row.levelUp} language={language} />}
    <ZoneTools text={fixed ? row.correction! : row.text} translation={row.translation} language={language} align="right"
      open={open} onToggle={() => setOpen(value => !value)} />
  </View>;
}

function Typing() {
  const colors = useColors();
  const reduced = useReducedMotion();
  return <View accessible accessibilityLiveRegion="polite" accessibilityLabel="L2 is typing"
    style={[styles.bubble, styles.theirs, styles.typing, { backgroundColor: theirFill(colors) }]}>
    {[0, 1, 2].map(index => <Animated.View key={index} style={[styles.dot, { backgroundColor: colors.muted }, !reduced && {
      animationName: { '0%, 60%, 100%': { opacity: 0.3 }, '30%': { opacity: 1 } }, animationDuration: '1000ms',
      animationDelay: `${index * 140}ms`, animationIterationCount: 'infinite',
    }]} />)}
  </View>;
}

export function LevelRing({ levelUp, size }: { levelUp: ZoneLevelUp; size: number }) {
  const color = termStatusColor(levelUp.to, useColors());
  return <ProgressRing progress={levelUp.to / 4} size={size} color={color}><ArrowUp size={size * .46} color={color} strokeWidth={3} /></ProgressRing>;
}

function LevelUpRow({ levelUp, language }: { levelUp: ZoneLevelUp; language: LanguageCode }) {
  const colors = useColors();
  return <Animated.View entering={enter.rise} accessible accessibilityLiveRegion="polite" style={styles.levelUp}
    accessibilityLabel={`${levelUp.term} moved up from ${TERM_STATUSES[levelUp.from]} to ${TERM_STATUSES[levelUp.to]}`}>
    <LevelRing levelUp={levelUp} size={22} />
    <Text style={[styles.levelText, { color: colors.muted }]}>
      <Text accessibilityLanguage={language} style={[styles.strong, { color: colors.text }]}>{levelUp.term}</Text>
      {`  ${TERM_STATUSES[levelUp.from]} → `}
      <Text style={[styles.strong, { color: termStatusColor(levelUp.to, colors) }]}>{TERM_STATUSES[levelUp.to]}</Text>
    </Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  turnGap: { marginTop: space.md },
  l2: { alignItems: 'flex-start', gap: 2 },
  bubble: { maxWidth: '84%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9 },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 6 },
  withPhoto: { width: '84%', paddingTop: 6, paddingHorizontal: 6 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 15, marginBottom: 7 },
  underPhoto: { paddingHorizontal: 8, paddingBottom: 3 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  line: { fontFamily: 'Inter-Medium', fontSize: 19, lineHeight: 26, letterSpacing: -0.2 },
  translation: { fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 21, marginTop: 3 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 2 },
  toolsMine: { alignSelf: 'flex-end', marginLeft: 0, marginRight: 2 },
  tool: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  mineGroup: { alignItems: 'flex-end', gap: 2 },
  mineText: { fontFamily: 'Inter-Medium', fontSize: 18, lineHeight: 25, letterSpacing: -0.2 },
  draft: { borderWidth: 1.5, borderStyle: 'dashed' },
  filled: { fontFamily: 'Inter-Bold' },
  correction: { alignItems: 'flex-end', maxWidth: '88%', gap: 2, paddingRight: 4 },
  better: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 22, textAlign: 'right' },
  right: { textAlign: 'right' },
  typing: { flexDirection: 'row', gap: 6, minHeight: 44, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  levelUp: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: 4, minHeight: 26 },
  levelText: { fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 20, flexShrink: 1 },
  strong: { fontFamily: 'Inter-SemiBold' },
});
