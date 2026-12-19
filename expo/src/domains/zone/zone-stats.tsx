import { Check, Minus, X } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { Sheet } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { TERM_STATUSES, termStatusColor } from '@/domains/vocabulary/level-progress-ring';
import { ZONE_GOLD } from '@/theme/modes';
import { space } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { BatteryGlyph } from './battery-glyph';
import type { ZoneView } from './use-zone-session';
import { LevelRing } from './zone-thread';

export function ZoneStats({ view, language, open, onClose }: { view: ZoneView; language: LanguageCode; open: boolean; onClose: () => void }) {
  const colors = useColors();
  const { battery, practised, replies, answered } = view;
  const gained = battery ? battery.now - battery.before : 0;
  return <Sheet open={open} title="This session" onClose={onClose}>
    <View style={styles.body}>
      {battery && <View style={styles.battery} accessible
        accessibilityLabel={`Language Battery ${battery.now} percent${gained > 0 ? `, up ${gained} in this session` : ''}`}>
        <BatteryGlyph level={battery.now} size={26} color={colors.text} fill={ZONE_GOLD.fill} />
        <Text style={[styles.percent, { color: colors.text }]}>{battery.now}%</Text>
        {gained > 0 && <Text style={[styles.gain, { color: colors.success }]}>+{gained}%</Text>}
      </View>}
      <Label variant="muted">
        {answered === 0 ? 'No replies yet. A few more and the Battery starts to charge.'
          : `${answered} ${answered === 1 ? 'reply' : 'replies'}: ${replies.right} right, ${replies.fixed} with a correction.`}
      </Label>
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
  battery: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  percent: { fontFamily: 'Inter-Bold', fontSize: 34, lineHeight: 40, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  gain: { fontFamily: 'Inter-SemiBold', fontSize: 18, lineHeight: 24 },
  words: { gap: space.md },
  word: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  copy: { flex: 1, minWidth: 0 },
  term: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 23 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  strong: { fontFamily: 'Inter-SemiBold' },
});
