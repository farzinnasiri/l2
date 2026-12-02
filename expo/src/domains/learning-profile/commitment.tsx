import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useQuery } from 'convex/react';
import { clearPreloadedSource, preload, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Check, Volume2, VolumeX } from 'lucide-react-native';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import { COMMITMENT_BEATS, L2_PROMISES, LEARNER_PROMISES, type CommitmentBeatId } from '@l2/domains/learning-profile/ui/onboarding/commitment-content';
import { COMMITMENT_NARRATION } from '@l2/domains/learning-profile/commitment-narration';
import { motionTiming } from '@/theme/motion';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { Button, Field, IconButton, Label, useColors } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { SetupChrome, useSetupTransition } from './setup-chrome';

const openingExpressions = ['neutral', 'thinking', 'happy', 'winking'] as const;
const sections: Record<CommitmentBeatId, readonly string[]> = {
  'honesty': [
    "{name}, before we go any further, I want to be straight with you.",
    "This only works if we’re honest with each other from the start.",
  ],
  'messy': [
    "Chaotic, some days. Things won’t click when you want them to.",
    "And then they’ll click when you least expect it.",
    "That doesn’t mean you’re bad at this. It means you’re learning.",
  ],
  'support': [
    "I won’t pretend it’s going to be easy. But I will make sure you’re never doing it alone.",
    "I’ll remember what trips you up.",
    "I’ll notice the things you keep stepping around.",
    "I’ll push, gently, when you need pushing—and back off when you don’t.",
  ],
  'real-talk': [
    "I’m a little green guy with two eyes and no arms.",
    "But you learning this language is kind of my whole thing.",
    "I take it seriously—even if I look ridiculous doing it.",
  ],
  'deal': [...L2_PROMISES, ...LEARNER_PROMISES],
  signature: ['Sign your name below, and let’s begin. I’ll bring the patience. You bring the nerve to keep trying.'],
};
const estimatedDuration = new Map(COMMITMENT_NARRATION.map(({ beatId, text }) => [
  beatId, Math.max(4, text.trim().split(/\s+/).length / 2.2),
]));
const leadWords: Partial<Record<CommitmentBeatId, number>> = { messy: 5, 'real-talk': 3, deal: 11 };

export function Commitment({ name, onSign, onBack, onSealed, busy, error }: {
  name: string; onSign: () => Promise<boolean>; onBack: () => void; onSealed: () => void; busy: boolean; error: string;
}) {
  const assets = useQuery(api.domains.learning_profile.commitment_narration_interface.list, {});
  const p = useColors();
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const [expression, setExpression] = useState(0);
  const [step, setStep] = useState(-1);
  const [signature, setSignature] = useState('');
  const [voiceOn, setVoiceOn] = useState(true);
  const [sealed, setSealed] = useState(false);
  const signing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const milestone = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beat = COMMITMENT_BEATS[step];
  const page = sealed ? 'sealed' : beat?.id ?? 'promise';
  const transition = useSetupTransition(page);

  useEffect(() => {
    if (step >= 0 || reducedMotion) return;
    const interval = setInterval(() => setExpression(index => (index + 1) % openingExpressions.length), 2400);
    return () => clearInterval(interval);
  }, [reducedMotion, step]);

  function back() {
    if (busy || sealed || transition.moving) return;
    if (step < 0) onBack();
    else transition.move(-1, () => setStep(step - 1));
  }

  const backRef = useRef(back);
  useLayoutEffect(() => { backRef.current = back; });
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { backRef.current(); return true; });
    return () => listener.remove();
  }, []));
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (milestone.current) clearTimeout(milestone.current);
  }, []);
  useEffect(() => {
    if (!assets) return;
    const warm = assets.map(({ url }) => Promise.resolve(preload(url)).then(() => url).catch(() => null));
    return () => { void Promise.all(warm).then(urls => Promise.allSettled(urls.filter(url => url !== null).map(clearPreloadedSource))); };
  }, [assets]);
  useEffect(() => {
    if (!beat) return;
    createWideEvent('commitment_beat_view').set('commitment.beat', beat.id)
      .set('commitment.position', step + 1).success().emit();
  }, [beat, step]);

  async function sign() {
    if (signing.current || signature.trim().length < 2) return;
    signing.current = true;
    if (!await onSign()) { signing.current = false; return; }
    setSealed(true);
    milestone.current = setTimeout(() => play('hero.milestone'), reducedMotion ? 0 : 260);
    createWideEvent('commitment_signed').set('commitment.signature_length', signature.trim().length)
      .set('commitment.beats_viewed', COMMITMENT_BEATS.length).success().emit();
    timer.current = setTimeout(onSealed, reducedMotion ? 450 : 1750);
  }

  const last = beat?.id === 'signature';
  const url = beat && assets?.find(asset => asset.beatId === beat.id)?.url;
  if (sealed) return <CommitmentSeal name={signature.trim()} />;
  return <SetupChrome page={page}
    title={beat?.title ?? 'Can we make a deal?'}
    subtitle={beat ? undefined : 'Not terms and conditions. Just something honest between you and me.'}
    progress={beat ? { step: step + 1, total: COMMITMENT_BEATS.length } : undefined}
    primary={busy ? 'Saving…' : beat?.action ?? 'Okay, tell me'}
    disabled={last && signature.trim().length < 2} busy={busy || transition.moving} error={error}
    onBack={back} animatedStyle={transition.style}
    onPrimary={() => {
      if (last) { void sign(); return; }
      if (step < 0) play('overlay.open');
      transition.move(1, () => setStep(step + 1));
    }}>
    <View style={{ alignItems: 'center', gap: 12 }}>
      <CoachFace expression={beat?.expression ?? openingExpressions[expression]} size={128} />
      <Label variant="caption" color={p.accent}>{beat?.eyebrow ?? 'Before we begin'}</Label>
      <IconButton icon={voiceOn ? Volume2 : VolumeX} label={voiceOn ? 'Mute L2’s narration' : 'Enable L2’s narration'}
        selected={voiceOn} onPress={() => setVoiceOn(value => !value)} />
    </View>
    {beat && <>
      <View accessibilityLabel={`Part ${step + 1} of ${COMMITMENT_BEATS.length}`}
        style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
        {COMMITMENT_BEATS.map((item, index) => <View key={item.id} style={{ width: 20, height: 4,
          borderRadius: 2, backgroundColor: index <= step ? p.accent : p.border, opacity: index < step ? 0.45 : 1 }} />)}
      </View>
      {url && voiceOn && !busy
        ? <Narration key={beat.id} url={url} beat={beat} name={name} />
        : <BeatCopy key={beat.id} beat={beat} name={name} />}
      {last && <Field label="Your signature" placeholder={name.trim() || 'Sign your name'} value={signature}
        onChangeText={setSignature} autoCapitalize="words" autoComplete="name" maxLength={100}
        style={{ fontSize: 25, textAlign: 'center' }} returnKeyType="done" onSubmitEditing={() => void sign()} />}
    </>}
  </SetupChrome>;
}

type BeatCopyProps = { beat: typeof COMMITMENT_BEATS[number]; name: string };

function BeatCopy({ beat, name, progress = 0, speaking = false }: BeatCopyProps & { progress?: number; speaking?: boolean }) {
  const p = useColors();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (speaking && !reduced) {
      pulse.set(withRepeat(withSequence(withTiming(1, { duration: 460 }), withTiming(0, { duration: 460 })), -1));
    } else {
      pulse.set(0);
    }
    return () => cancelAnimation(pulse);
  }, [pulse, reduced, speaking]);
  const bubble = useAnimatedStyle(() => ({
    opacity: 0.75 + pulse.get() * 0.25,
    transform: [{ scale: reduced ? 1 : 1 + pulse.get() * 0.035 }],
  }));
  const regions = sections[beat.id];
  const weights = regions.map(line => line.split(/\s+/).length);
  const lead = leadWords[beat.id] ?? 0;
  const spoken = progress * (lead + weights.reduce((sum, words) => sum + words, 0)) - lead;
  let boundary = 0;
  let active = 0;
  for (const words of weights) {
    boundary += words;
    if (boundary >= spoken) break;
    active += 1;
  }
  return <>
    <Animated.View style={[{ alignSelf: 'center', backgroundColor: p.accentSoft, padding: 10, borderRadius: 16 }, bubble]}>
      <Label color={p.accent}>{beat.aside}{speaking ? '  ·  ♪' : ''}</Label>
    </Animated.View>
    {regions.map((line, index) => {
      const focused = speaking && index === Math.min(active, regions.length - 1);
      return <Animated.View key={line} entering={reduced ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out).delay(index * 90)}
        style={{ gap: 6, opacity: speaking && !focused ? 0.55 : 1, padding: 8, borderRadius: 12,
          backgroundColor: focused ? p.accentSoft : 'transparent' }}>
        {beat.id === 'deal' && (index === 0 || index === L2_PROMISES.length) &&
          <Label variant="heading">{index === 0 ? 'I promise' : 'I need you to promise'}</Label>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {beat.id === 'deal' && <Check size={18} color={p.success} />}
          <Label style={{ flex: 1 }}>{line.replace('{name}', name.trim() || 'Hey')}</Label>
        </View>
      </Animated.View>;
    })}
  </>;
}

function CommitmentSeal({ name }: { name: string }) {
  const p = useColors();
  const reduced = useReducedMotion();
  const wave = useSharedValue(0);
  const arrival = useSharedValue(0);
  useEffect(() => {
    if (!reduced) {
      wave.set(withTiming(1, { ...motionTiming('ui'), duration: 1200 }));
      arrival.set(withTiming(1, { ...motionTiming('ui'), duration: 500 }));
    }
    return () => { cancelAnimation(wave); cancelAnimation(arrival); };
  }, [arrival, reduced, wave]);
  const ring = useAnimatedStyle(() => ({
    opacity: reduced ? 0 : Math.sin(wave.get() * Math.PI) * 0.7,
    transform: [{ scale: 0.55 + Math.min(wave.get() * 0.9, 0.45) + Math.max(0, wave.get() - 0.5) * 0.32 }],
  }));
  const face = useAnimatedStyle(() => {
    const progress = reduced ? 1 : arrival.get();
    return {
      opacity: progress,
      transform: [{ scale: 0.78 + 0.22 * progress }, { rotate: `${-6 * (1 - progress)}deg` }],
    };
  });
  return <Animated.View accessibilityLiveRegion="assertive" entering={reduced ? undefined : FadeIn.duration(motionDuration.surface).easing(motionEasing.out)}
    style={[StyleSheet.absoluteFill, { backgroundColor: p.background, alignItems: 'center', justifyContent: 'center', gap: 24 }]}>
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 310, height: 310, borderRadius: 155,
      borderColor: p.success, borderWidth: 2 }, ring]} />
    <Animated.View style={face}>
      <CoachFace expression="excited" size={128} />
    </Animated.View>
    <Animated.View entering={reduced ? undefined : FadeInUp.duration(380).delay(320).easing(motionTiming('ui').easing)
      .withInitialValues({ opacity: 0, transform: [{ translateY: 14 }] })} style={{ alignItems: 'center', gap: 8 }}>
      <Label variant="title">Deal.</Label>
      <Label variant="muted">I’m with you, {name}.</Label>
    </Animated.View>
  </Animated.View>;
}

function Narration({ url, beat, name }: BeatCopyProps & { url: string }) {
  const player = useAudioPlayer(url, { updateInterval: 100 });
  const active = useRef(false);
  const status = useAudioPlayerStatus(player);
  const [error, setError] = useState(false);

  const play = useCallback(async () => {
    setError(false);
    try {
      await setLearningAudioMode();
      if (!active.current) return;
      if (player.currentTime >= player.duration && player.duration > 0) await player.seekTo(0);
      if (active.current) player.play();
    } catch {
      if (active.current) setError(true);
    }
  }, [player]);

  useEffect(() => {
    active.current = true;
    void play();
    return () => { active.current = false; };
  }, [play]);

  const duration = Number.isFinite(status.duration) && status.duration > 0 ? status.duration : estimatedDuration.get(beat.id);
  return <>
    <BeatCopy beat={beat} name={name} speaking={status.playing}
      progress={duration ? Math.min(1, status.currentTime / duration) : 0} />
    <Button label={status.playing ? 'Pause L2' : 'Hear L2 say this'} variant="secondary"
      onPress={() => { if (status.playing) player.pause(); else void play(); }} />
    {!!(error || status.error) && <Label variant="caption" accessibilityLiveRegion="polite">
      Narration is unavailable. You can read the promise here.
    </Label>}
  </>;
}
