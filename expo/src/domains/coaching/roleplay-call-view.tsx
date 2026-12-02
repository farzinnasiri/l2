import { useAction } from 'convex/react';
import { useAudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import { AudioLines, Captions, Keyboard, Phone, PhoneOff, RotateCcw } from 'lucide-react-native';
import { useCallback, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import { Button, Card, Label, useColors } from '@/components/ui';
import { loadSpeech, speechWav } from '@/domains/vocabulary/speech-wav';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';
import { useL2 } from '@/shell/l2-provider';
import { LANGUAGES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { DEFAULT_VOICE } from '@l2/platform/audio/tts-config';
import { CoachDictation } from './coach-dictation';
import { RoleplayComposer, RoleplayGoals, roleplayContact, roleplayRepair, styles, supportOptions,
  type RoleplayChannelProps, type RoleplayTurnEvidence } from './structured-ui';

type Line = { content: string; url?: string | null };
let nextAudioFile = 0;

// One player handles both cached greetings and generated speech. A revision cancels
// pending generation as well as clips that are already playing.
export function useRoleplayAudio(language: LanguageCode, callerVoice?: string) {
  const player = useAudioPlayer(null, { updateInterval: 150 });
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const { profile } = useL2();
  const voiceId = callerVoice ?? profile?.voice ?? DEFAULT_VOICE;
  const speed = profile?.speed === 'slow' || profile?.speed === 'fast' ? profile.speed : 'normal';
  const [phase, setPhase] = useState<'idle' | 'loading' | 'speaking' | 'failed'>('idle');
  const revision = useRef(0);
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const focused = useRef(false);

  const stop = useCallback(() => {
    revision.current++;
    cleanup.current?.();
    cleanup.current = undefined;
    setPhase('idle');
  }, []);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; stop(); };
  }, [stop]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { if (state !== 'active') stop(); });
    return () => subscription.remove();
  }, [stop]);

  function play(lines: Line[]) {
    stop();
    if (!lines.length || !focused.current || AppState.currentState === 'background') return;
    const playback = revision.current;

    async function playLine(index: number, url?: string) {
      if (revision.current !== playback) return;
      cleanup.current?.();
      cleanup.current = undefined;
      const line = lines[index];
      if (!line) { setPhase('idle'); return; }
      setPhase('loading');
      let dispose: (() => void) | undefined;
      try {
        let uri = url;
        if (!uri) {
          const pcm = await loadSpeech({ text: line.content, language: LANGUAGES[language].label, voiceId, speed }, speak);
          if (revision.current !== playback) return;
          const wav = speechWav(pcm);
          if (Platform.OS === 'web') {
            const objectUrl = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
            uri = objectUrl;
            dispose = () => URL.revokeObjectURL(objectUrl);
          } else {
            const file = new File(Paths.cache, `l2-call-${Date.now()}-${nextAudioFile++}.wav`);
            file.create();
            dispose = () => { if (file.exists) file.delete(); };
            await file.write(wav);
            uri = file.uri;
          }
        }
        await setLearningAudioMode();
        if (revision.current !== playback) { dispose?.(); return; }
        player.replace(uri);
        const clipTimeout = setTimeout(failed, 5000);
        const listener = player.addListener('playbackStatusUpdate', status => {
          if (status.error) failed();
          else if (status.didJustFinish) void startLine(index + 1);
          else if (status.playing && status.isLoaded && !status.isBuffering) {
            clearTimeout(clipTimeout);
            setPhase('speaking');
          }
        });
        cleanup.current = () => {
          listener.remove();
          clearTimeout(clipTimeout);
          try { player.pause(); } catch { /* Player may have been released on unmount. */ }
          try { dispose?.(); } catch { /* The cache file can be reclaimed by the OS. */ }
        };
        player.play();
      } catch {
        if (!cleanup.current || revision.current !== playback) dispose?.();
        failed();
      }

      function failed() {
        if (revision.current !== playback) return;
        if (url) { void playLine(index); return; }
        stop();
        setPhase('failed');
      }
    }

    function startLine(index: number) {
      return playLine(index, lines[index]?.url ?? undefined);
    }

    void startLine(0);
  }

  return { phase, play, stop };
}

export function RoleplayCallView({ session, messages, language, underOverlayHeader, canContinue, disabled, busy, sending,
  status, review, recovery, draft, setDraft, onStart, onEnd, onSend }: RoleplayChannelProps & {
    review: ReactNode;
    recovery?: { error: string | null; retry?: () => void; dismiss: () => void };
  }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const audio = useRoleplayAudio(language, session.greetingAudioVoice);
  const { name, role } = roleplayContact(session);
  const [transcript, setTranscript] = useState(false);
  const [typing, setTyping] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micError, setMicError] = useState('');
  const [now, setNow] = useState(Date.now);
  const [presentedTurn, setPresentedTurn] = useState<number>();
  const [ending, setEnding] = useState(false);
  const [openedCompleted] = useState(session.status === 'completed');
  const support = useRef({ transcriptVisible: false, replayed: false });
  const active = session.status === 'active';
  const completed = session.status === 'completed';
  const elapsed = Math.max(0, Math.floor(((session.completedAt ?? now) - (session.startedAt ?? now)) / 1000));
  const timer = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const latest = messages.findLast(message => message.role === 'npc' && message.content.trim());
  const promptTurn = latest?.turnIndex;
  const playNewReply = useEffectEvent(() => {
    if (!latest || promptTurn === presentedTurn || ending || micBusy || openedCompleted) return;
    const lines = messages.filter(message => message.role === 'npc' && message.turnIndex === promptTurn && message.content.trim());
    setPresentedTurn(promptTurn);
    audio.play(lines.map(message => ({
      content: message.content,
      url: message.turnIndex === 0 ? session.greetingAudioUrl : undefined,
    })));
  });

  useEffect(() => {
    if (active || completed) playNewReply();
  }, [active, completed, promptTurn, micBusy]);

  useEffect(() => {
    if (!active) return;
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, [active]);

  function submit(content: string, actualInput: RoleplayTurnEvidence['actualInput'], usedSuggestion = false) {
    const sent = onSend(content, { actualInput, supportFlags: {
      transcriptVisible: transcript || support.current.transcriptVisible,
      replayed: support.current.replayed,
      usedTranslation: false,
      usedSuggestion,
    } });
    if (sent) {
      audio.stop();
      support.current = { transcriptVisible: false, replayed: false };
    }
    return sent;
  }

  const head = underOverlayHeader && (width >= 640 ? styles.threadHeadWide : styles.threadHeadCompact);
  const finalTurnLoaded = session.turnCount === 0 || messages.some(message => message.role === 'user' && message.turnIndex === session.turnCount);
  if (completed && (openedCompleted || ending || (finalTurnLoaded && presentedTurn === promptTurn &&
      audio.phase !== 'loading' && audio.phase !== 'speaking'))) return review;

  if (session.status === 'ready') return <ScrollView style={styles.fill} contentContainerStyle={[styles.column, head]}
    keyboardShouldPersistTaps="handled">
    <Card style={callStyles.brief}>
      <View style={callStyles.identity}>
        <Label variant="caption" color={colors.accent}>Practice Call</Label>
        <Label variant="title">{name}</Label>
        {!!role && <Label variant="muted">{role}</Label>}
        {!!session.scenario?.title && session.scenario.title !== name && <Label>{session.scenario.title}</Label>}
        <Label variant="caption" style={[callStyles.badge, { backgroundColor: colors.mutedSurface }]}>
          {supportOptions.find(option => option.id === (session.request.difficulty ?? 'adaptive'))?.label}
        </Label>
      </View>
      <RoleplayGoals session={session} />
      <Button icon={Phone} label={busy ? 'Connecting…' : 'Start Call'} disabled={!canContinue || busy} onPress={onStart} />
      {status}
    </Card>
  </ScrollView>;

  const unavailable = disabled || micBusy || completed || ending;
  const callStatus = ending ? 'Ending call…' : sending ? 'Thinking…' : micBusy ? 'Listening…'
    : audio.phase === 'speaking' ? 'They’re speaking…' : audio.phase === 'loading' ? 'Connecting audio…'
      : completed ? 'Call ended' : 'Your turn';

  return <View style={[styles.fill, head]}>
    <ScrollView contentContainerStyle={[styles.column, callStyles.stage]} keyboardShouldPersistTaps="handled">
      <View style={callStyles.identity}>
        <View style={[callStyles.halo, { borderColor: audio.phase === 'speaking' ? colors.accent : colors.border }]}>
          <View style={[callStyles.avatar, { backgroundColor: colors.accentSoft }]}>
            <Label variant="title" color={colors.accent}>{Array.from(name)[0]?.toLocaleUpperCase()}</Label>
          </View>
        </View>
        <Label variant="title" style={callStyles.center}>{name}</Label>
        {!!role && <Label variant="muted" style={callStyles.center}>{role}</Label>}
        <Label style={callStyles.timer} variant="muted">{timer}</Label>
        <View style={styles.actions}>
          {audio.phase === 'speaking' && <AudioLines size={16} color={colors.accent} />}
          <Label variant="caption" accessibilityLiveRegion="polite">{callStatus}</Label>
        </View>
      </View>
      <Button style={callStyles.transcriptToggle} label={transcript ? 'Hide transcript' : 'Transcript'} icon={Captions}
        selected={transcript} variant="secondary" onPress={() => {
          if (!transcript) support.current.transcriptVisible = true;
          setTranscript(!transcript);
        }} />
      {transcript && <Card variant="quiet" style={styles.section}>
        {messages.filter(message => message.role !== 'scene').map(message =>
          <View key={message._id}>
            <Label variant="caption" color={colors.accent}>{message.speakerName}</Label>
            <Label>{message.content}</Label>
          </View>)}
      </Card>}
      {audio.phase === 'failed' && <Label variant="muted">Audio couldn’t play. Try Replay line or open the transcript.</Label>}
    </ScrollView>
    <View style={[styles.reviewDock, callStyles.dock]}>
      {status}
      {recovery && <View style={styles.section}>
        <Label variant="muted" accessibilityLiveRegion="polite">{recovery.error || 'Couldn’t confirm your reply.'}</Label>
        <Label variant="muted">Retry this reply, or dismiss it to use the mic, type, or ask them to repeat.</Label>
        <View style={styles.actions}>
          <Button label="Retry reply" variant="secondary" disabled={!recovery.retry || busy} onPress={() => recovery.retry?.()} />
          <Button label="Dismiss" variant="ghost" disabled={busy} onPress={() => {
            recovery.dismiss();
            setTyping(true);
            setMicError('');
          }} />
        </View>
      </View>}
      {!!micError && <Label variant="muted" accessibilityLiveRegion="polite">{micError}</Label>}
      {typing && <RoleplayComposer draft={draft} onChange={setDraft} disabled={unavailable}
        onSend={() => { if (submit(draft, 'typed')) setDraft(''); }} />}
      {!micBusy && <View style={callStyles.controls}>
        <Button label={typing ? 'Use microphone' : 'Type instead'} icon={Keyboard} variant="ghost" disabled={completed || ending}
          onPress={() => setTyping(!typing)} />
        <Button label={roleplayRepair[language].call} variant="ghost" disabled={unavailable}
          onPress={() => submit(roleplayRepair[language].call, 'typed', true)} />
      </View>}
      <View style={callStyles.controls}>
        {!typing && !completed && !ending && <View style={micBusy ? callStyles.recording : callStyles.control}>
          <View style={micBusy ? callStyles.recording : [callStyles.controlCircle, { backgroundColor: colors.mutedSurface }]}>
            <CoachDictation label="Start speaking" expanded={micBusy} disabled={disabled || ending}
              onBusy={value => { if (value) audio.stop(); setMicBusy(value); }} onError={setMicError}
              onText={content => {
                if (!submit(content, 'transcribed')) {
                  setDraft(content.slice(0, 2000));
                  setTyping(true);
                }
              }} />
          </View>
          {!micBusy && <Label variant="caption">Mic</Label>}
        </View>}
        {!micBusy && <CallControl label="Replay line" icon={RotateCcw} disabled={!latest || completed || ending}
          onPress={() => {
            if (!latest) return;
            support.current.replayed = true;
            audio.play([{ content: latest.content, url: latest.turnIndex === 0 ? session.greetingAudioUrl : undefined }]);
          }} />}
        {completed ? <Button label="View feedback" variant="secondary" onPress={() => { audio.stop(); setEnding(true); }} />
          : <CallControl label="End Call" icon={PhoneOff} danger disabled={busy || sending || ending}
            onPress={() => {
              audio.stop();
              setEnding(true);
              setMicBusy(false);
              void onEnd().then(ended => { if (!ended) setEnding(false); });
            }} />}
      </View>
    </View>
  </View>;
}

function CallControl({ label, icon: Icon, danger, disabled, onPress }: {
  label: string;
  icon: typeof Phone;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [callStyles.control, (disabled || pressed) && { opacity: 0.55 }]}>
    <View style={[callStyles.controlCircle, { backgroundColor: danger ? colors.danger + '22' : colors.mutedSurface }]}>
      <Icon size={20} color={danger ? colors.danger : colors.text} />
    </View>
    <Label variant="caption" color={danger ? colors.danger : colors.muted}>{label}</Label>
  </Pressable>;
}

const callStyles = StyleSheet.create({
  brief: { alignSelf: 'center', width: '100%', maxWidth: 440, padding: 24, gap: 20 },
  stage: { gap: 16 },
  identity: { alignItems: 'center', gap: 6 },
  center: { textAlign: 'center' },
  badge: { borderRadius: 12, paddingVertical: 4, paddingHorizontal: 10, marginTop: 4 },
  halo: { padding: 5, borderRadius: 48, borderWidth: 1, marginBottom: 4 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  timer: { fontVariant: ['tabular-nums'] },
  transcriptToggle: { alignSelf: 'center' },
  dock: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 12, rowGap: 4 },
  recording: { flex: 1, minWidth: 150 },
  control: { minWidth: 68, alignItems: 'center', gap: 4 },
  controlCircle: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
