import { useAction, useMutation, useQuery } from 'convex/react';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Captions, Clock3, Info, Mic, MicOff, PhoneOff, Sparkles } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { motionTiming } from '@/theme/motion';
import { localValue } from '@/platform/storage/local-value';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { formatSpeakingDuration, groupCaptionFragments, type CaptionFragment, type SpeakingHelpIntent } from '@l2/domains/speaking/model';
import { createSpeakingStartAttempt, type SpeakingStartAttempt } from '@l2/domains/speaking/start-attempt';
import * as Crypto from 'expo-crypto';
import type { SpeakingVoice } from '@l2/domains/speaking/model';
import type { SpeakingAvailability } from './structured-model';
import type { OpenAILiveTransport } from '@l2/platform/audio/openai-live-webrtc';
import { prepareLiveSpeaking, watchSpeakingBackground } from '@/platform/audio/live-speaking-transport';
import { speakingCaption } from './structured-speaking-caption';
import { CoachFace } from './coach-face';
import { CoachFaceFlight } from './coach-face-flight';
import { StructuredError, StructuredPage } from './structured-ui';

export type LiveSpeakingProps = {
  profileId: Id<'learningProfiles'>;
  learningActivityId?: Id<'masteryMissions'>;
  aim?: string;
  availability: SpeakingAvailability;
  voice: SpeakingVoice;
  onExternal?: () => void;
  onExit?: () => void;
};

function availabilityMessage(availability: LiveSpeakingProps['availability']) {
  switch (availability.reason) {
    case 'no_schedule': return 'Choose a Coach Appointment before speaking with L2.';
    case 'appointment_later': return availability.nextAppointment
      ? `Speaking opens ${new Date(availability.nextAppointment.startAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.`
      : 'Speaking opens during your Coach Appointment.';
    case 'daily_budget': return 'You’ve used today’s five-minute speaking time.';
    case 'cycle_budget': return `Your speaking time renews ${new Date(availability.cycleRenewsAt).toLocaleDateString()}.`;
    case 'active_session': return 'A Speaking Session is already open.';
    case 'not_enough_time': return 'There isn’t a useful minute left in this Coach Appointment.';
    default: return 'Speaking is unavailable right now.';
  }
}

const captionsPreference = 'l2-speaking-captions';
const timing = motionTiming('ui');
const appearing = FadeIn.duration(timing.duration).easing(timing.easing).reduceMotion(ReduceMotion.System);
const leaving = FadeOut.duration(motionTiming('press').duration).reduceMotion(ReduceMotion.System);

export function LiveSpeaking({ profileId, availability, voice, learningActivityId, aim, onExternal, onExit }: LiveSpeakingProps) {
  const colors = useColors();
  const play = useInteractionSound();
  const { height } = useWindowDimensions();
  const admit = useMutation(api.domains.speaking.interface.admit);
  const acknowledge = useMutation(api.domains.speaking.interface.acknowledgeAnswer);
  const end = useMutation(api.domains.speaking.interface.end);
  const help = useAction(api.domains.speaking.actions_interface.sendHelp);
  const [id, setId] = useState<Id<'speakingSessions'> | null>(null);
  const session = useQuery(api.domains.speaking.interface.get, id ? { speakingSessionId: id } : 'skip');
  const [startup, setStartup] = useState<'microphone' | 'creating' | 'connecting' | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [captionAnnouncement, setCaptionAnnouncement] = useState('');
  const endingRef = useRef(false);
  const [ending, setEnding] = useState(false);
  const [finalizationDelayed, setFinalizationDelayed] = useState(false);
  const [providerStarted, setProviderStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [muteBusy, setMuteBusy] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [remoteSpeaking, setRemoteSpeaking] = useState(false);
  const [finalizationTimedOut, setFinalizationTimedOut] = useState(false);
  const remoteSpeakingRef = useRef(false);
  const speakingRelease = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [addedTime, setAddedTime] = useState(0);
  const [fragments, setFragments] = useState<CaptionFragment[]>([]);
  const [now, setNow] = useState(Date.now);
  const transport = useRef<OpenAILiveTransport | null>(null);
  const attempt = useRef<SpeakingStartAttempt | null>(null);
  const admitted = useRef<Id<'speakingSessions'> | null>(null);
  const appliedAnswer = useRef(false);
  const mounted = useRef(false);
  const received = useRef(new Set<string>());
  const closeInFlight = useRef(false);
  const terminalCue = useRef(false);
  const readyCue = useRef(false);
  const terminal = session?.lifecycle === 'closed' || session?.lifecycle === 'failed'
    || session?.lifecycle === 'reconciling' || session?.lifecycle === 'quarantined';
  const interactive = session?.lifecycle === 'active' && providerStarted && !ending && !finalizationDelayed && !finalizationTimedOut && !connectionError;
  const canUseCycle = availability.reason === 'daily_budget' && availability.canUseCycleAllowance;

  useEffect(() => {
    try { setCaptions(localValue.get(captionsPreference) !== 'hidden'); }
    catch { /* Keep captions on if storage is unavailable. */ }
  }, []);

  const warn = useCallback(() => {
    if (terminalCue.current) return;
    terminalCue.current = true;
    play('notification.warning');
  }, [play]);

  const close = useCallback(async (sessionId: Id<'speakingSessions'>) => {
    if (closeInFlight.current) return;
    closeInFlight.current = true;
    endingRef.current = true;
    if (mounted.current) {
      setFinalizationDelayed(false);
      setFinalizationTimedOut(false);
      setEnding(true);
    }
    try { transport.current?.sendClose(); } catch { /* Convex also closes the call. */ }
    try { await end({ speakingSessionId: sessionId }); }
    catch {
      if (mounted.current && admitted.current === sessionId) {
        setError('Couldn’t confirm the call ended. Try ending it again.');
        setEnding(false);
        setFinalizationDelayed(true);
      }
    } finally { closeInFlight.current = false; }
  }, [end]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(speakingRelease.current);
      attempt.current?.cancel();
      const current = admitted.current;
      if (current) void close(current);
      const connection = transport.current;
      transport.current = null;
      connection?.cleanup();
    };
  }, [close]);

  useEffect(() => {
    if (terminal || !session?.providerAnswerSdp || !transport.current || appliedAnswer.current || endingRef.current) return;
    const connection = transport.current;
    appliedAnswer.current = true;
    setStartup('connecting');
    void connection.applyAnswer(session.providerAnswerSdp).then(() => {
      if (transport.current === connection && !endingRef.current) return acknowledge({ speakingSessionId: session.id });
    }).catch(() => {
      if (transport.current !== connection || endingRef.current) return;
      warn();
      setConnectionError('Couldn’t connect the audio session.');
      void close(session.id);
    });
  }, [session, acknowledge, close, terminal, warn]);

  useEffect(() => {
    if (!terminal) return;
    admitted.current = null;
    transport.current?.cleanup();
    transport.current = null;
    clearTimeout(speakingRelease.current);
    speakingRelease.current = undefined;
    if (session?.lifecycle === 'closed' && !terminalCue.current) {
      terminalCue.current = true;
      play('overlay.close');
    } else if (session?.lifecycle === 'failed') warn();
  }, [terminal, session?.lifecycle, play, warn]);

  useEffect(() => {
    if (!id || terminal) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    const stopWatching = watchSpeakingBackground(() => void close(id));
    return () => { clearInterval(timer); stopWatching(); };
  }, [close, id, terminal]);

  useEffect(() => {
    if (!interactive || readyCue.current) return;
    readyCue.current = true;
    play('interaction.confirm');
  }, [interactive, play]);

  useEffect(() => {
    if (!ending || terminal) return;
    const timer = setTimeout(() => {
      transport.current?.cleanup();
      transport.current = null;
      setFinalizationTimedOut(true);
    }, 20_000);
    return () => clearTimeout(timer);
  }, [ending, terminal]);

  const failed = session?.lifecycle === 'failed';
  const returning = !connectionError && !failed && (finalizationTimedOut || terminal);
  const captionBlocks = useMemo(() => groupCaptionFragments(fragments), [fragments]);
  const latest = captionBlocks.at(-1);
  useEffect(() => {
    if (!captions || !latest?.text || !interactive) {
      setCaptionAnnouncement('');
      return;
    }
    const timer = setTimeout(() => setCaptionAnnouncement(`${latest.speaker === 'learner' ? 'You' : 'L2'}: ${latest.text}`), 900);
    return () => clearTimeout(timer);
  }, [captions, interactive, latest]);
  const exit = useRef(onExit);
  useEffect(() => { exit.current = onExit; }, [onExit]);
  useEffect(() => {
    if (!returning) return;
    const timer = setTimeout(() => exit.current?.(), 900);
    return () => clearTimeout(timer);
  }, [returning]);

  async function start(useCycleAllowance = false) {
    if (attempt.current || (id && !(terminal && (failed || connectionError))) || (!availability.canStart && !(useCycleAllowance && canUseCycle))) return;
    if (id) {
      endingRef.current = false;
      setFinalizationTimedOut(false);
      setConnectionError(null);
      setCaptionAnnouncement('');
      setId(null);
      setEnding(false);
      setFinalizationDelayed(false);
      setProviderStarted(false);
      setMuted(false);
      setMuteBusy(false);
      setAudioBlocked(false);
      setAddedTime(0);
      setFragments([]);
      setRemoteSpeaking(false);
      clearTimeout(speakingRelease.current);
      speakingRelease.current = undefined;
      remoteSpeakingRef.current = false;
      received.current.clear();
      appliedAnswer.current = false;
      readyCue.current = false;
    }
    play('interaction.subtle');
    setStartup('microphone');
    setError(null);
    terminalCue.current = false;
    const requestId = Crypto.randomUUID();
    const current = createSpeakingStartAttempt({
      prepare: signal => prepareLiveSpeaking({
        signal,
        onEvent: event => {
          if (!mounted.current || current.cancelled) return;
          if (event.type === 'session.started') setProviderStarted(true);
          if (event.type === 'session.closed') {
            const sessionId = admitted.current;
            if (sessionId && !endingRef.current) void close(sessionId);
          }
          if (event.type === 'session.input_audio.muted') setMuted(true);
          if (event.type === 'session.input_audio.unmuted') setMuted(false);
          if (event.type === 'error' && typeof event.message === 'string') setError(event.message);
          const fragment = speakingCaption(event, received.current.size + 1);
          if (!fragment || received.current.has(fragment.eventId)) return;
          received.current.add(fragment.eventId);
          setFragments(existing => [...existing, fragment]);
        },
        onConnectionState: state => {
          if (current.cancelled || !mounted.current || !transport.current || !admitted.current || endingRef.current || (state !== 'failed' && state !== 'disconnected')) return;
          warn();
          setConnectionError('The audio connection was lost.');
          void close(admitted.current);
        },
        onRemoteLevel: level => {
          if (!mounted.current || current.cancelled) return;
          if (level > 0.055) {
            clearTimeout(speakingRelease.current);
            speakingRelease.current = undefined;
            if (!remoteSpeakingRef.current) {
              remoteSpeakingRef.current = true;
              setRemoteSpeaking(true);
            }
          } else if (remoteSpeakingRef.current && speakingRelease.current === undefined) {
            speakingRelease.current = setTimeout(() => {
              speakingRelease.current = undefined;
              remoteSpeakingRef.current = false;
              setRemoteSpeaking(false);
            }, 500);
          }
        },
        onAudioBlocked: () => { if (mounted.current && !current.cancelled) setAudioBlocked(true); },
      }),
      admit: async connection => {
        setStartup('creating');
        const result = await admit({
          learningProfileId: profileId, learningActivityId, voice, requestId, sdp: connection.offerSdp,
          requestedSeconds: learningActivityId ? 180 : 6000, useCycleAllowance: useCycleAllowance || undefined,
        });
        if ('denied' in result) throw new Error(result.code);
        return result;
      },
      close: speakingSessionId => end({ speakingSessionId }),
    });
    attempt.current = current;
    const stopWatchingStartup = watchSpeakingBackground(() => current.cancel());
    try {
      const result = await current.run();
      if (result.kind === 'cancelled' || attempt.current !== current) return;
      transport.current = result.transport;
      admitted.current = result.speakingSessionId;
      setNow(Date.now());
      setId(result.speakingSessionId);
    } catch (reason) {
      if (!current.cancelled && mounted.current) {
        warn();
        setError(reason instanceof Error && reason.name === 'NotAllowedError'
          ? 'Allow microphone access, then try again.'
          : reason instanceof Error && reason.name === 'SpeakingUnavailable'
            ? reason.message
            : 'Couldn’t start speaking. Check your microphone and Coach Appointment, then try again.');
      }
    } finally {
      stopWatchingStartup();
      if (attempt.current === current) {
        attempt.current = null;
        if (mounted.current && !admitted.current) setStartup(null);
      }
    }
  }

  function cancel() {
    attempt.current?.cancel();
    attempt.current = null;
    setStartup(null);
  }

  async function toggleMute() {
    const connection = transport.current;
    if (!connection || muteBusy) return;
    setMuteBusy(true);
    setError(null);
    try {
      await connection.setMuted(!muted);
      setMuted(!muted);
      play('interaction.toggle');
    }
    catch { setMuted(true); setError('Couldn’t change the microphone state.'); }
    finally { setMuteBusy(false); }
  }

  function toggleCaptions() {
    setCaptions(!captions);
    play('interaction.toggle');
    try { localValue.set(captionsPreference, captions ? 'hidden' : 'visible'); }
    catch { /* The in-session control still works. */ }
  }

  function requestHelp(intent: SpeakingHelpIntent) {
    if (!id || !interactive) return;
    play('interaction.subtle');
    void help({ speakingSessionId: id, intent }).catch(() => setError('That help isn’t available yet.'));
  }

  if (connectionError || failed) return <StructuredPage>
    <Label variant="heading">Couldn’t connect</Label>
    <StructuredError message={connectionError ?? 'L2 couldn’t start this conversation. No speaking time was used.'} />
    {!terminal && !finalizationTimedOut && !finalizationDelayed &&
      <Label variant="muted" accessibilityLiveRegion="polite">Ending the call…</Label>}
    {!terminal && id && (finalizationDelayed || finalizationTimedOut) &&
      <Button label="Try ending again" variant="secondary" onPress={() => void close(id)} />}
    {finalizationDelayed && <StructuredError message={error} />}
    {terminal && (availability.canStart || canUseCycle) &&
      <Button label={availability.canStart ? 'Try again' : 'Try again using 30-day time'} onPress={() => void start(!availability.canStart)} />}
    {onExit && <Button label="Back to Chat" variant="ghost" onPress={onExit} />}
  </StructuredPage>;
  if (id && returning) return <StructuredPage>
    <Label variant="heading" accessibilityLiveRegion="polite">{session?.lifecycle === 'closed'
      ? 'Conversation complete' : 'The call ended while L2 was confirming the final time.'}</Label>
    {onExit && <Button label="Back to Chat" variant="ghost" onPress={onExit} />}
  </StructuredPage>;
  if (id || startup) {
    const elapsed = session ? Math.max(0, Math.floor((now - session.startsAt) / 1000)) : 0;
    const recommended = session ? Math.max(1, Math.round((session.conversationCutoffAt - session.startsAt) / 1000)) : 0;
    const maximum = session ? Math.max(recommended, Math.round((session.hardDeadlineAt - session.startsAt) / 1000)) : 0;
    const target = Math.min(maximum, recommended + addedTime);
    const extension = Math.min(300, maximum - target);
    const helpOptions: [SpeakingHelpIntent, string][] = [['slower', 'Slower'], ['repeat', 'Repeat'], ['help_me_start', 'Help me start']];
    const blocks = captions ? captionBlocks.slice(-3) : [];
    const expression = !interactive ? 'happy' : remoteSpeaking
      ? latest?.speaker === 'l2' && latest.text.trim().length > 80 ? 'excited' : 'happy'
      : latest?.speaker === 'learner' && latest.text.trim().length > 12 ? 'wideEyed' : 'happy';
    const status = ending ? 'Wrapping up…' : finalizationDelayed ? 'Couldn’t confirm the call ended'
      : interactive ? muted ? 'Microphone muted' : remoteSpeaking ? 'L2 is speaking' : 'Listening'
      : startup === 'microphone' ? 'Opening your microphone…'
        : startup === 'creating' ? 'Creating your conversation…' : 'Connecting…';

    return <Animated.View entering={appearing} style={callStyles.call}>
      {session && <View style={callStyles.controls}>
        <SpeakingTimer elapsed={elapsed} target={target} maximum={maximum} />
        {interactive && extension >= 60 && elapsed >= target && <Button label={`Add ${formatSpeakingDuration(extension)}`} variant="secondary"
          onPress={() => { setAddedTime(current => current + extension); requestHelp('continue'); }} />}
      </View>}
      <View style={callStyles.face}>
        <CoachFace expression={expression}
          size={Math.min(180, Math.max(100, height * 0.22))} />
        <Label accessibilityLiveRegion="polite">{status}</Label>
      </View>
      <Text aria-live="polite" accessibilityLiveRegion="polite" style={callStyles.announcement}>{captionAnnouncement}</Text>
      <ScrollView style={callStyles.captions} contentContainerStyle={callStyles.captionList} accessibilityLabel="Live captions">
        <StructuredError message={error} />
        {blocks.map(block => <Animated.View key={block.id} entering={appearing} exiting={leaving} style={callStyles.caption}>
          <Label variant="caption" style={callStyles.speaker}>{block.speaker === 'learner' ? 'You' : 'L2'}</Label>
          <Label style={callStyles.captionText}>{block.text}</Label>
        </Animated.View>)}
      </ScrollView>
      <View style={callStyles.dock}>
        {id ? <>
          <View style={callStyles.controls}>{helpOptions.map(([intent, label]) => <Button key={intent}
            label={label} variant="secondary" disabled={!interactive} onPress={() => requestHelp(intent)} />)}</View>
          <View style={callStyles.controls}>
            {audioBlocked && interactive && <Button label="Enable audio" variant="secondary" onPress={() => {
              void transport.current?.enableRemoteAudio().then(() => setAudioBlocked(false)).catch(() => setError('Couldn’t start audio playback.'));
            }} />}
            <IconButton icon={Captions} label={captions ? 'Hide captions' : 'Show captions'} selected={captions} onPress={toggleCaptions} />
            <IconButton icon={muted ? MicOff : Mic} label={muted ? 'Unmute microphone' : 'Mute microphone'} disabled={!interactive || muteBusy}
              selected={muted} onPress={() => void toggleMute()} />
            <Button icon={PhoneOff} label={ending ? 'Ending…' : 'End'} style={{ backgroundColor: colors.danger }} disabled={ending} onPress={() => {
              if (!terminalCue.current) { terminalCue.current = true; play('overlay.close'); }
              void close(id);
            }} />
          </View>
          {onExit && finalizationDelayed && <Button label="Back to Chat" variant="ghost" onPress={onExit} />}
        </> : <Button label="Cancel startup" variant="secondary" onPress={cancel} />}
      </View>
    </Animated.View>;
  }

  return <StructuredPage>
    <Animated.View entering={appearing} style={callStyles.ready}>
      <View style={callStyles.face}><CoachFaceFlight><CoachFace size={112} /></CoachFaceFlight></View>
      <Label variant="title" style={callStyles.center}>Let’s talk</Label>
      <Label variant="muted" style={callStyles.center}>{aim ?? 'A little conversation in your learning language.'}</Label>
      <StructuredError message={error} />
      <Button label={canUseCycle
        ? error ? `Use 30-day time · ${formatSpeakingDuration(availability.cycleRemainingSeconds)} left` : 'Use 30-day time'
        : 'Start in L2'} icon={Mic} disabled={!availability.canStart && !canUseCycle}
        onPress={() => void start(Boolean(canUseCycle))} />
      {!availability.canStart && !canUseCycle && <Label variant="muted" style={callStyles.center}>{availabilityMessage(availability)}</Label>}
      {onExternal && <View style={callStyles.controls}>
        <Button icon={Sparkles} label="Use my own AI" variant="secondary" onPress={onExternal} />
        <OwnAiHelp />
      </View>}
      {onExit && <Button label="Back to Chat" variant="ghost" onPress={onExit} />}
    </Animated.View>
  </StructuredPage>;
}

function useSpeakingTooltip() {
  const root = useRef<ComponentRef<typeof View>>(null);
  const [visible, setVisible] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = visible || pinned;
  function hide() { setVisible(false); setPinned(false); }

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      hide();
      event.stopPropagation();
    }
    function dismissOutside(event: PointerEvent) {
      const element = root.current as unknown as HTMLElement | null;
      if (event.target instanceof Node && !element?.contains(event.target)) hide();
    }
    document.addEventListener('keydown', dismissOnEscape, true);
    document.addEventListener('pointerdown', dismissOutside);
    return () => {
      document.removeEventListener('keydown', dismissOnEscape, true);
      document.removeEventListener('pointerdown', dismissOutside);
    };
  }, [open]);

  return { root, open, trigger: {
    onHoverIn: () => setVisible(true),
    onHoverOut: () => setVisible(false),
    onFocus: () => setVisible(true),
    onBlur: hide,
    onPress: () => { if (pinned) hide(); else setPinned(true); },
  } };
}

function OwnAiHelp() {
  const colors = useColors();
  const { root, open, trigger } = useSpeakingTooltip();
  return <View ref={root} style={callStyles.help}>
    <Pressable accessibilityRole="button" accessibilityLabel="About using your own AI" accessibilityState={{ expanded: open }}
      {...trigger} style={callStyles.info}>
      <Info size={16} color={colors.muted} />
    </Pressable>
    {open && <View pointerEvents="none" accessibilityRole="tooltip" style={[callStyles.tooltip, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Label variant="caption">Use ChatGPT, Gemini, Claude, or another AI with voice mode. Copy L2’s prompt, talk there, then bring the conversation back here.</Label>
    </View>}
  </View>;
}

function SpeakingTimer({ elapsed, target, maximum }: { elapsed: number; target: number; maximum: number }) {
  const colors = useColors();
  const reducedMotion = useReducedMotion();
  const progress = target > 0 ? Math.min(1, elapsed / target) : 0;
  const fill = useSharedValue(progress);
  const { root, open, trigger } = useSpeakingTooltip();
  const remaining = `${formatSpeakingDuration(Math.max(0, maximum - elapsed))} available`;
  useEffect(() => {
    fill.set(reducedMotion ? progress : withTiming(progress, { duration: 1_000, easing: Easing.linear }));
  }, [fill, progress, reducedMotion]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));

  return <View ref={root} style={callStyles.timerGroup}>
    <Pressable focusable accessibilityRole="progressbar" accessibilityLabel="Speaking time" accessibilityHint={remaining}
      accessibilityValue={{ min: 0, max: target, now: Math.min(elapsed, target), text: `${formatSpeakingDuration(elapsed)} elapsed, ${remaining}` }}
      {...trigger} style={[callStyles.timer, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Animated.View pointerEvents="none" style={[callStyles.timerFill, { backgroundColor: colors.accentSoft }, fillStyle]} />
      <Clock3 size={16} color={colors.accent} />
      <Label style={callStyles.tabular}>{formatSpeakingDuration(elapsed)}</Label>
      <Label variant="caption" style={callStyles.tabular}>/ {formatSpeakingDuration(target)}</Label>
    </Pressable>
    {open && <View accessibilityRole="tooltip" pointerEvents="none"
      style={[callStyles.remainingTooltip, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Label variant="caption">{remaining}</Label>
    </View>}
  </View>;
}

const callStyles = StyleSheet.create({
  help: { position: 'relative', zIndex: 1 },
  info: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tooltip: { position: 'absolute', right: 0, bottom: 48, width: 240, borderRadius: 12, borderWidth: 1, padding: 10 },
  ready: { width: '100%', maxWidth: 384, alignSelf: 'center', gap: 12, paddingVertical: 32 },
  center: { textAlign: 'center' },
  call: { flex: 1, width: '100%', maxWidth: 672, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  face: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingVertical: 8 },
  timerGroup: { zIndex: 1, alignItems: 'center' },
  remainingTooltip: { position: 'absolute', top: '100%', marginTop: 4, minWidth: 135, alignItems: 'center', padding: 6, borderWidth: 1, borderRadius: 8 },
  announcement: { position: 'absolute', width: 1, height: 1, overflow: 'hidden' },
  timer: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 6 },
  timerFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  tabular: { fontVariant: ['tabular-nums'] },
  captions: { flexGrow: 1, flexBasis: 100 },
  captionList: { gap: 8, paddingVertical: 4 },
  caption: { flexDirection: 'row', gap: 10, alignItems: 'baseline' },
  speaker: { minWidth: 28, fontFamily: 'Inter-SemiBold' },
  captionText: { flex: 1 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 },
  dock: { gap: 6 },
});
