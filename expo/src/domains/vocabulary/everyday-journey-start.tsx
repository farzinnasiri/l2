import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { EVERYDAY_BANDS, EVERYDAY_JOURNEY_POLICY } from '@shared/vocabulary/everyday_bands';
import { captureEverydayJourneyFailure, captureEverydayJourneyInteraction } from '@/domains/vocabulary/everyday-journey-observability';
import { Sheet } from '@/components/sheet';
import { Button, Label, useColors } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { motionTiming } from '@/theme/motion';

const preparation = [
  ['Finding your first ten words', 28],
  ['Checking your Term Library', 62],
  ['Adding today’s Practice', 88],
  ['Ready', 100],
] as const;
const source = { 'everyday.source': 'home' };

export function EverydayJourneyStart({ learningProfileId, open, onClose }: {
  learningProfileId: Id<'learningProfiles'>;
  open: boolean;
  onClose: () => void;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const wide = useWindowDimensions().width >= 640;
  const { profile } = useL2();
  const language = profile ? LANGUAGES[profile.learningLanguage].label : 'target-language';
  const activate = useMutation(api.domains.vocabulary.everyday_journey.activate);
  const [phase, setPhase] = useState<'invitation' | 'preparing' | 'ready'>('invitation');
  const [step, setStep] = useState(0);
  const [error, setError] = useState(false);
  const startAfterClose = useRef(false);
  const saving = useRef(false);

  useEffect(() => {
    if (open) captureEverydayJourneyInteraction(String(learningProfileId), 'activation_opened', source);
  }, [learningProfileId, open]);

  useEffect(() => {
    if (phase !== 'preparing') return;
    const checking = setTimeout(() => setStep(1), 560);
    const adding = setTimeout(() => setStep(2), 1180);
    return () => { clearTimeout(checking); clearTimeout(adding); };
  }, [phase]);

  async function start() {
    if (saving.current) return;
    saving.current = true;
    setError(false);
    setPhase('preparing');
    setStep(0);
    captureEverydayJourneyInteraction(String(learningProfileId), 'activation_started', source);
    try {
      await Promise.all([
        activate({ learningProfileId }),
        new Promise(resolve => setTimeout(resolve, reduceMotion ? 1200 : 1850)),
      ]);
      setStep(3);
      if (!reduceMotion) await new Promise(resolve => setTimeout(resolve, 240));
      setPhase('ready');
      play('hero.milestone');
    } catch (failure) {
      setPhase('invitation');
      setError(true);
      play('notification.error');
      captureEverydayJourneyFailure(String(learningProfileId), 'activation_failed', failure, source);
    } finally {
      saving.current = false;
    }
  }

  function dismiss() {
    if (saving.current) return;
    captureEverydayJourneyInteraction(String(learningProfileId), phase === 'ready' ? 'first_practice_deferred' : 'activation_dismissed', source);
    onClose();
  }

  function afterExit() {
    setPhase('invitation');
    setStep(0);
    setError(false);
    if (!startAfterClose.current) return;
    startAfterClose.current = false;
    router.push({ pathname: '/practice', params: { scope: 'everyday_1000', size: '10', mode: 'smart' } });
  }

  const title = phase === 'preparing' ? 'Getting your first ten ready' : phase === 'ready' ? 'You’re on your way' : 'The words you’ll use most';
  const [stepLabel, percent] = preparation[step];
  const timing = motionTiming('surface');
  return <Sheet open={open} title={title} variant="adaptive" dismissible={phase !== 'preparing'} onClose={dismiss} onClosed={afterExit}
    heading={<View style={styles.hero}>
      <CoachFace size={wide ? 100 : 76} expression={phase === 'ready' ? 'excited' : phase === 'preparing' ? 'thinking' : 'happy'} />
      <Label variant="heading" style={styles.heroTitle}>{title}</Label>
    </View>} bodyStyle={styles.body}>
    <Animated.View key={phase} entering={reduceMotion ? FadeIn.duration(motionDuration.press).easing(motionEasing.out) : FadeInRight.duration(timing.duration).easing(timing.easing)}
      style={styles.panel}>
      {phase === 'invitation' && <>
        <Label>Every day you’ll learn {EVERYDAY_JOURNEY_POLICY.termsPerStep} of the most useful {language} words.</Label>
        <Label variant="muted">Finish today’s practice and the next set unlocks. You’ll build up the 1,000 words you hear and use most often.</Label>
        {error && <Label variant="caption" color={p.danger} accessibilityLiveRegion="polite">Couldn’t start the Journey. Try again.</Label>}
        <View style={styles.actions}>
          <Button label="Not now" variant="secondary" style={styles.action} onPress={dismiss} />
          <Button label="Start this Journey" style={styles.action} onPress={() => void start()} />
        </View>
      </>}
      {phase === 'preparing' && <>
        <Label>I’m setting up your {language} path.</Label>
        <View accessibilityRole="progressbar" accessibilityLabel="Journey preparation progress"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} style={[styles.track, { backgroundColor: p.mutedSurface }]}>
          <View style={[styles.track, { width: `${percent}%`, backgroundColor: p.accent }]} />
        </View>
        <Label variant="caption" accessibilityLiveRegion="polite">{stepLabel} · {percent}%</Label>
      </>}
      {phase === 'ready' && <>
        <View style={styles.readiness}><Check size={21} color={p.success} /><Label>Your first ten {language} words are ready.</Label></View>
        <View accessibilityLabel="Everyday 1000 Journey path" style={styles.path}>
          {EVERYDAY_BANDS.map((band, index) => <View key={band.priority} style={styles.stop}>
            <View style={[styles.mark, { backgroundColor: index === 0 ? p.accent : p.mutedSurface }]} />
            <Label variant="caption">{band.priority * EVERYDAY_JOURNEY_POLICY.termsPerPriority}</Label>
          </View>)}
        </View>
        <View style={styles.actions}>
          <Button label="Later" variant="secondary" style={styles.action} onPress={dismiss} />
          <Button label="Start Practice" style={styles.action} onPress={() => {
            startAfterClose.current = true;
            captureEverydayJourneyInteraction(String(learningProfileId), 'first_practice_started', { 'everyday.source': 'activation' });
            onClose();
          }} />
        </View>
      </>}
    </Animated.View>
  </Sheet>;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroTitle: { flex: 1, fontFamily: 'Inter-Bold', fontSize: 22, lineHeight: 28 },
  body: { paddingHorizontal: 20, paddingTop: 12 },
  panel: { minHeight: 156, gap: 14, justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { flexGrow: 1, flexBasis: 0 },
  track: { height: 8, borderRadius: 4 },
  readiness: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  path: { flexDirection: 'row', gap: 8 },
  stop: { flex: 1, gap: 6, alignItems: 'flex-start' },
  mark: { width: 10, height: 10, borderRadius: 5 },
});
