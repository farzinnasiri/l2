import { useAction } from 'convex/react';
import { Languages, MessageSquareText, Square, Volume2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Doc } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { FEATURES } from '@backend/platform/features';
import { useRoleplayAudio } from './roleplay-call-view';
import { useStructuredOperation } from './structured-session-state';
import { RoleplayComposer, RoleplayGoals, StructuredError, roleplayContact, roleplayRepair, styles, type RoleplayChannelProps } from './structured-ui';

export function RoleplayTextView({ session, messages, language, underOverlayHeader, canContinue, disabled, busy, sending,
  status, draft, setDraft, onStart, onEnd, onSend }: RoleplayChannelProps) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const { name, role } = roleplayContact(session);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [playingId, setPlayingId] = useState<string>();
  const audio = useRoleplayAudio(language);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const follow = useRef(messages.some(message => message.role === 'user'));
  const support = useRef({ replayed: false, usedTranslation: false });
  const ready = session.status === 'ready';

  function send(content: string, usedSuggestion = false) {
    const accepted = onSend(content, { actualInput: 'typed', supportFlags: {
      ...support.current, transcriptVisible: true, usedSuggestion,
    } });
    if (accepted) {
      support.current = { replayed: false, usedTranslation: false };
      audio.stop();
      follow.current = true;
      scroller.current?.scrollToEnd({ animated: false });
    }
    return accepted;
  }

  return <View style={[styles.fill, underOverlayHeader && (width >= 640 ? styles.threadHeadWide : styles.threadHeadCompact)]}>
    <View style={[styles.column, textStyles.header, { borderColor: colors.border }]}>
      <View style={[textStyles.avatar, { backgroundColor: colors.accentSoft }]}>
        <MessageSquareText size={20} color={colors.accent} />
      </View>
      <View style={textStyles.contact}>
        <Label variant="heading">{name}</Label>
        {!!role && <Label variant="muted">{role}</Label>}
      </View>
      <Button label="Goals" selected={goalsOpen} variant="secondary" onPress={() => setGoalsOpen(!goalsOpen)} />
    </View>
    {goalsOpen && <View style={[styles.column, textStyles.goals, { backgroundColor: colors.mutedSurface }]}>
      <RoleplayGoals session={session} />
    </View>}
    <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={styles.column} keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => { if (follow.current) scroller.current?.scrollToEnd({ animated: false }); }}
      scrollEventThrottle={32} onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
        follow.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 72;
      }}>
      <View style={[textStyles.scene, { backgroundColor: colors.mutedSurface }]}>
        <Label variant="caption">Scene</Label>
        <Label>{session.scenario?.scenes[0]?.setupTranslation || session.scenario?.scenes[0]?.setup || session.scenario?.setting}</Label>
        {!!session.scenario?.participantContext && <Label variant="muted">{session.scenario.participantContext}</Label>}
        <RoleplayGoals session={session} />
      </View>
      {messages.filter(message => message.role !== 'scene' || message.turnIndex > 0).map(message => {
        if (message.role === 'scene') return <View key={message._id} style={textStyles.scene}>
          <Label variant="caption">Scene</Label><Label>{message.translation || message.content}</Label>
        </View>;
        const isPlaying = playingId === message._id && (audio.phase === 'loading' || audio.phase === 'speaking');
        return <TextMessage key={message.clientTurnId ?? message._id} message={message}
          onTranslate={() => { support.current.usedTranslation = true; }}
          isPlaying={isPlaying}
          onReplay={FEATURES.TTS_ENABLED ? () => {
            if (isPlaying) { audio.stop(); return; }
            support.current.replayed = true;
            setPlayingId(message._id);
            audio.play([{ content: message.content }]);
          } : undefined} />;
      })}
      {audio.phase === 'failed' && <Label variant="muted">Couldn’t play this message. Tap Listen to try again.</Label>}
      {status}
    </ScrollView>
    <View style={[styles.reviewDock, textStyles.dock]}>
      {ready ? <Button label={busy ? 'Opening…' : 'Open conversation'} disabled={!canContinue || busy} onPress={onStart} />
        : <>
          <View style={textStyles.tools}>
            <Button label={roleplayRepair[language].text} variant="secondary" disabled={disabled} onPress={() => send(roleplayRepair[language].text, true)} />
            <Button label="Finish" variant="ghost" disabled={busy || sending} onPress={() => { audio.stop(); void onEnd(); }} />
          </View>
          <RoleplayComposer draft={draft} onChange={setDraft} disabled={disabled}
            onSend={() => { if (send(draft)) setDraft(''); }} />
        </>}
    </View>
  </View>;
}

function TextMessage({ message, onTranslate, isPlaying, onReplay }: {
  message: Doc<'roleplayMessages'>;
  onTranslate: () => void;
  isPlaying: boolean;
  onReplay?: () => void;
}) {
  const colors = useColors();
  const translate = useAction(api.platform.ai.interface.translateCoachText);
  const operation = useStructuredOperation();
  const [translation, setTranslation] = useState(message.translation);
  const [open, setOpen] = useState(false);
  const mine = message.role === 'user';

  function toggleTranslation() {
    if (open) { setOpen(false); return; }
    void operation.run(async () => {
      setTranslation(translation || await translate({ text: message.content }));
      setOpen(true);
      onTranslate();
    }, 'Couldn’t translate this message.');
  }

  return <View style={[textStyles.message, mine && textStyles.mine]}>
    <View style={[textStyles.bubble, mine ? textStyles.sent : textStyles.received,
      { backgroundColor: mine ? colors.accentSoft : colors.mutedSurface }]}>
      <Text selectable style={[textStyles.copy, { color: colors.text }]}>{message.content}</Text>
      {open && <Label variant="muted">{translation}</Label>}
      <StructuredError message={operation.error} />
    </View>
    {!mine && <View style={textStyles.bubbleActions}>
      {onReplay && <IconButton icon={isPlaying ? Square : Volume2} label={isPlaying ? 'Stop audio' : 'Listen to message'}
        size={16} selected={isPlaying} onPress={onReplay} />}
      <IconButton icon={Languages} label={operation.busy ? 'Translating…' : open ? 'Hide translation' : 'Translate message'}
        size={16} selected={open} disabled={operation.busy} onPress={toggleTranslation} />
    </View>}
  </View>;
}

const textStyles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  contact: { flex: 1, minWidth: 0, gap: 2 },
  goals: { borderRadius: 16, padding: 14 },
  scene: { gap: 8, padding: 14, borderRadius: 12 },
  message: { maxWidth: '85%', alignSelf: 'flex-start' },
  mine: { alignSelf: 'flex-end' },
  bubble: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  sent: { borderBottomRightRadius: 5 },
  received: { borderBottomLeftRadius: 5 },
  copy: { fontFamily: 'Inter-Regular', fontSize: 16, lineHeight: 23 },
  bubbleActions: { flexDirection: 'row', alignItems: 'center' },
  dock: { gap: 8 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
});
