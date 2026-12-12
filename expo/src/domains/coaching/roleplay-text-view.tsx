import { useAction } from 'convex/react';
import { Languages, Square, Volume2 } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Doc } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { GlassChip } from './chip-rail';
import { TurnBubble } from './coach-message';
import { useRoleplayAudio } from './roleplay-call-view';
import { useStructuredOperation } from './structured-session-state';
import { RoleplayComposer, RoleplayGoals, SessionHeader, StructuredError, roleplayContact, roleplayRepair, styles, type RoleplayChannelProps } from './structured-ui';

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
    <SessionHeader title={name} detail={`Goals · ${session.turnCount} ${session.turnCount === 1 ? 'turn' : 'turns'}`}
      onOpen={() => setGoalsOpen(true)} openLabel="Show roleplay goals"
      finish={ready ? undefined : { label: 'Finish roleplay', disabled: busy || sending, busy, onPress: () => { audio.stop(); void onEnd(); } }} />
    <Sheet title="Roleplay goals" open={goalsOpen} onClose={() => setGoalsOpen(false)} variant="adaptive">
      <Label variant="title">{name}</Label>
      {!!role && <Label variant="muted">{role}</Label>}
      <RoleplayGoals session={session} />
    </Sheet>
    <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={styles.column} keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      onLayout={() => { if (follow.current) scroller.current?.scrollToEnd({ animated: false }); }}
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
          onReplay={() => {
            if (isPlaying) { audio.stop(); return; }
            support.current.replayed = true;
            setPlayingId(message._id);
            audio.play([{ content: message.content }]);
          }} />;
      })}
      {audio.phase === 'failed' && <Label variant="muted">Couldn’t play this message. Tap Listen to try again.</Label>}
      {status}
    </ScrollView>
    <View style={[styles.reviewDock, textStyles.dock]}>
      {ready ? <Button label={busy ? 'Opening…' : 'Open conversation'} disabled={!canContinue || busy} onPress={onStart} />
        : <>
          <View style={textStyles.tools}>
            <GlassChip label={roleplayRepair[language].text} disabled={disabled} onPress={() => send(roleplayRepair[language].text, true)} />
          </View>
          <RoleplayComposer language={language} draft={draft} onChange={setDraft} disabled={disabled}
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

  if (mine) return <TurnBubble mine content={message.content} />;
  return <TurnBubble hideAvatar content={message.content}>
    {open && <Label variant="muted">{translation}</Label>}
    <StructuredError message={operation.error} />
    <View style={textStyles.bubbleActions}>
      {onReplay && <IconButton icon={isPlaying ? Square : Volume2} label={isPlaying ? 'Stop audio' : 'Listen to message'}
        size={16} selected={isPlaying} onPress={onReplay} />}
      <IconButton icon={Languages} label={operation.busy ? 'Translating…' : open ? 'Hide translation' : 'Translate message'}
        size={16} selected={open} disabled={operation.busy} onPress={toggleTranslation} />
    </View>
  </TurnBubble>;
}

const textStyles = StyleSheet.create({
  scene: { gap: 8, padding: 14, borderRadius: 12 },
  bubbleActions: { flexDirection: 'row', alignItems: 'center' },
  dock: { gap: 8 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
});
