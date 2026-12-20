import { Check, Minus, X } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { TERM_STATUSES, termStatusColor } from '@/domains/vocabulary/level-progress-ring';
import { space } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { EnergyBar } from './energy-bar';
import type { ZoneView } from './use-zone-session';
import { LevelRing } from './zone-thread';

export function ZoneStats({ view, language, open, onClose }: { view: ZoneView; language: LanguageCode; open: boolean; onClose: () => void }) {
  const colors = useColors();
  const { battery, practised, replies, answered } = view;
  const gained = battery ? battery.now - battery.before : 0;
  return <Sheet open={open} title="This session" onClose={onClose}>
    <View style={styles.body}>
      {battery && <View style={styles.energy} accessible
        accessibilityLabel={`Language Battery ${battery.now} percent${gained > 0 ? `, up ${gained} in this session` : ''}`}>
        <View style={styles.battery}>
          <Text style={[styles.percent, { color: colors.text }]}>{battery.now}%</Text>
          <Label variant="muted" style={styles.grow}>Language Battery</Label>
          {gained > 0 && <View style={[styles.chip, { backgroundColor: colors.successSoft }]}>
            <Text style={[styles.gain, { color: colors.onSuccessSoft }]}>+{gained}%</Text>
          </View>}
        </View>
        {open && <EnergyBar level={battery.now} from={battery.before} height={14} round={7} track={colors.mutedSurface} duration={1100} />}
      </View>}
      {answered === 0 ? <Label variant="muted">No replies yet. A few more and the Battery starts to charge.</Label>
        : <View style={styles.replies} accessible
          accessibilityLabel={`${answered} ${answered === 1 ? 'reply' : 'replies'}: ${replies.right} right, ${replies.fixed} with a correction`}>
          <Label style={styles.strong}>{answered} {answered === 1 ? 'reply' : 'replies'}</Label>
          <View style={styles.dots}>
            {Array.from({ length: answered }, (_, index) => {
              const right = index < replies.right;
              const fixed = !right && index < replies.right + replies.fixed;
              return <View key={index} style={[styles.dot, { backgroundColor: right ? colors.success : fixed ? colors.warning : colors.mutedSurface }]}>
                {right ? <Check size={13} color={colors.onAccent} strokeWidth={3} /> : fixed ? <Minus size={13} color={colors.onAccent} strokeWidth={3} /> : null}
              </View>;
            })}
          </View>
          <Label variant="caption">{replies.fixed === 0 ? (replies.right === answered ? 'All of them right.' : `${replies.right} right.`) : `${replies.right} right, ${replies.fixed} with a correction.`}</Label>
        </View>}
      {practised.length > 0 && <View style={styles.words}>
        <Label style={styles.strong}>Words you used</Label>
        {practised.map(word => <View key={word.text} style={styles.word} accessible
          accessibilityLabel={`${word.text}, ${word.translation}. ${outcomeLabel(word.outcome)}. ${levelLabel(word)}`}>
          <OutcomeIcon outcome={word.outcome} />
          <View style={styles.copy}>
            <Text accessibilityLanguage={language} style={[styles.term, { color: colors.text }]}>{word.text}</Text>
            <Label variant="caption">{word.translation}</Label>
          </View>
          {word.levelUp ? <View style={styles.level}>
            <LevelRing levelUp={word.levelUp} size={22} />
            <Label variant="caption" color={termStatusColor(word.levelUp.to, colors)} style={styles.strong}>{TERM_STATUSES[word.levelUp.to]}</Label>
          </View> : <Label variant="caption" color={word.level !== null ? termStatusColor(word.level, colors) : undefined}>{levelLabel(word)}</Label>}
        </View>)}
      </View>}
    </View>
  </Sheet>;
}

type Word = ZoneView['practised'][number];

function outcomeLabel(outcome: Word['outcome']) {
  return outcome === 'right' ? 'Right' : outcome === 'close' ? 'Nearly' : outcome === 'miss' ? 'Missed' : 'Tapped';
}

function levelLabel(word: Word) {
  if (word.levelUp) return `Up to ${TERM_STATUSES[word.levelUp.to]}`;
  return word.level !== null ? TERM_STATUSES[word.level]! : 'Not in your Library';
}

function OutcomeIcon({ outcome }: { outcome: Word['outcome'] }) {
  const colors = useColors();
  if (outcome === 'right') return <Check size={18} color={colors.success} />;
  if (outcome === 'miss') return <X size={18} color={colors.warning} />;
  return <Minus size={18} color={colors.muted} />;
}

const styles = StyleSheet.create({
  body: { gap: space.lg, paddingBottom: space.lg },
  energy: { gap: space.sm },
  battery: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  grow: { flex: 1 },
  percent: { fontFamily: 'Inter-Bold', fontSize: 34, lineHeight: 40, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  chip: { alignSelf: 'center', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  gain: { fontFamily: 'Inter-Bold', fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
  replies: { gap: space.sm },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  words: { gap: space.md },
  word: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: { flex: 1, minWidth: 0 },
  term: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 23 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  strong: { fontFamily: 'Inter-SemiBold' },
});
