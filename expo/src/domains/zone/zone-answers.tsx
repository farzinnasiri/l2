import { Lightbulb, PenLine, Puzzle } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Label, useColors } from '@/components/ui';
import { CoachComposer } from '@/domains/coaching/coach-composer';
import { haptic } from '@/platform/haptics';
import { enter, glide } from '@/theme/motion';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { ZONE_MESSAGE_MAX_LENGTH, type ZoneReplyView, type ZoneTurnView } from '@shared/zone/model';
import type { ZoneSession } from './use-zone-session';
import { ZoneTools } from './zone-thread';

const TILE = 58;

function instruction(turn: ZoneTurnView, reply: ZoneReplyView | null, language: LanguageCode) {
  if (turn.say === 'tap' || turn.closing) return 'Tap your reply';
  if (!reply) return 'What do you want to say?';
  if (turn.cue) return turn.cue;
  if (turn.say === 'fill') return 'Pick the missing word';
  if (turn.say === 'type') return 'Type the missing word';
  return `Say it in ${LANGUAGES[language].label}`;
}

export function ZoneTray({ session, turn, language, onAnswered }: {
  session: ZoneSession; turn: ZoneTurnView | null; language: LanguageCode; onAnswered: (outcome: ReturnType<ZoneSession['pick']>, tapped: boolean) => void;
}) {
  const { wide } = useLayoutClass();
  const shortcuts = Platform.OS === 'web' && wide;
  const { choosing, sent } = session;
  const live = choosing !== null && turn !== null && choosing.key === turn.key;
  const reply = live ? session.reply : sent && turn && sent.turn.key === turn.key ? sent.reply : null;
  const typed = turn !== null && reply !== null && (turn.say === 'type' || turn.say === 'write');
  const spoken = turn !== null && (turn.say === 'tap' || turn.closing);

  const ask = turn ? instruction(turn, reply, language) : '';
  const colors = useColors();
  const Mode = !turn || turn.closing || turn.say === 'tap' ? null : turn.say === 'fill' ? Puzzle : PenLine;
  useEffect(() => { if (Mode) haptic('soft'); }, [Mode]);
  return <Animated.View entering={enter.fade} layout={glide} style={styles.tray}>
    {Mode && <Animated.View key={turn?.key} entering={enter.fade} pointerEvents="none"
      style={[styles.mode, { backgroundColor: colors.accentSurface, borderColor: colors.accent + '33' }]} />}
    <View style={styles.top}>
      <Animated.View key={ask} entering={enter.fade} style={[styles.askBox, styles.askRow]}>
        {Mode && <Mode size={16} color={colors.accent} strokeWidth={2.4} />}
        <Label style={styles.ask} color={Mode ? colors.accent : undefined} numberOfLines={1}>{ask || ' '}</Label>
      </Animated.View>
      <View style={styles.actions}>
        {typed && live && !session.helped && <Pill label={turn.say === 'type' ? 'Show me' : 'Help me'} icon
          onPress={() => { haptic('light'); session.help(); }} />}
        {turn && !turn.closing && <Pill label="Skip" disabled={!live} onPress={() => { haptic('selection'); session.skip(); }} />}
      </View>
    </View>
    <View style={{ minHeight: typed ? undefined : 3 * TILE + 2 * space.sm }}>
      {turn && !typed && <Animated.View key={`${turn.key}:${reply?.key ?? 'choose'}`} entering={enter.fade} style={styles.tiles}
        role="group" accessibilityLabel={instruction(turn, reply, language)}>
        {reply && turn.say === 'fill'
          ? reply.choices.map((word, index) => <ReplyTile key={word} text={word} language={language} disabled={!live}
            shortcut={shortcuts ? index + 1 : undefined} onPress={() => onAnswered(session.fill(word), false)} />)
          : turn.replies.map((option, index) => <ReplyTile key={option.key} disabled={!live} chosen={!live && reply?.key === option.key} language={language}
            text={spoken ? option.text : option.meaning} translation={spoken ? option.meaning : undefined}
            shortcut={shortcuts ? index + 1 : undefined} onPress={() => onAnswered(session.pick(option), spoken)} />)}
      </Animated.View>}
      {typed && reply && <Animated.View key={`${turn.key}:${reply.key}`} entering={enter.fade}>
        <CoachComposer value={session.draft} onChange={session.setDraft} disabled={!live} autoFocus language={language}
          maxLength={ZONE_MESSAGE_MAX_LENGTH} accessibilityLabel={instruction(turn, reply, language)}
          placeholder={turn.say === 'type' ? 'The missing word…' : reply.meaning}
          onSend={() => onAnswered(session.submit(), false)} />
      </Animated.View>}
    </View>
  </Animated.View>;
}

function ReplyTile({ text, translation, language, disabled, chosen, shortcut, onPress }: {
  text: string; translation?: string; language: LanguageCode; disabled: boolean; chosen?: boolean; shortcut?: number; onPress: () => void;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return <View style={[styles.tile, { backgroundColor: chosen ? colors.accentSoft : colors.card, borderColor: chosen ? colors.accent : colors.border,
    opacity: disabled && !chosen ? 0.4 : 1 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityLanguage={translation ? language : undefined}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.6 : 1 }]}>
      {shortcut && <Label variant="caption" style={styles.shortcut}>{shortcut}</Label>}
      <View style={styles.copy}>
        <Text style={[styles.choiceText, { color: colors.text }]}>{text}</Text>
        {open && !!translation && <Animated.View entering={enter.fade}>
          <Text style={[styles.meaning, { color: colors.muted }]}>{translation}</Text>
        </Animated.View>}
      </View>
    </Pressable>
    {!!translation && <ZoneTools text={text} translation={translation} language={language} open={open}
      onToggle={() => setOpen(value => !value)} />}
  </View>;
}

function Pill({ label, icon = false, disabled = false, onPress }: { label: string; icon?: boolean; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  const ink = icon ? colors.onAccentSoft : colors.text;
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} hitSlop={6} onPress={onPress}
    style={({ pressed }) => [styles.pill, {
      backgroundColor: icon ? colors.accentSoft : colors.mutedSurface, opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
    }]}>
    {icon && <Lightbulb size={15} color={ink} />}
    <Label color={ink} style={styles.pillText}>{label}</Label>
  </Pressable>;
}

const styles = StyleSheet.create({
  tray: { gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md },
  top: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  askBox: { flexShrink: 1 },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  mode: { position: 'absolute', top: 0, left: 0, right: 0, bottom: -120, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderTopWidth: 1 },
  ask: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  pill: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, borderRadius: radius.pill },
  pillText: { fontFamily: 'Inter-SemiBold', fontSize: 14 },
  tiles: { gap: space.sm },
  tile: { minHeight: TILE, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingRight: 6 },
  choice: { flex: 1, minHeight: TILE, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, paddingVertical: 8 },
  shortcut: { width: 22 },
  copy: { flex: 1, gap: 2 },
  choiceText: { fontFamily: 'Inter-Medium', fontSize: 18, lineHeight: 24 },
  meaning: { fontFamily: 'Inter-Regular', fontSize: 15, lineHeight: 20 },
});
