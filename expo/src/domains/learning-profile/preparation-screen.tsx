import { duration as motionDuration, easing as motionEasing } from '@/theme/motion';
import { useMutation, useQuery } from 'convex/react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { BookOpen, CalendarCheck, Check, Languages, MessagesSquare } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import { FEATURES } from '@l2/constants/features';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import type { L2Expression } from '@l2/platform/sensory/model';
import { buildGettingReadyPlan, type GettingReadyBeatId, type GettingReadyPlan } from '@l2/domains/learning-profile/ui/getting-ready/getting-ready-content';
import { Button, Card, Label, Waiting, useColors } from '@/components/ui';
import { preparationFailureMessage } from '@l2/domains/learning-profile/ui/getting-ready/preparation-error';
import { PreparationFace } from './preparation-face';
import { motionTiming } from '@/theme/motion';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { setupDestination } from '@/shell/return-destination';
import { uiLayout } from '@/theme/layout';

const activityIcons = { terms: Languages, reading: BookOpen, coach: MessagesSquare };
const expressions: Record<GettingReadyBeatId, L2Expression> = {
  listen: 'thinking', terms: 'thinking', reading: 'playful', plan: 'happy', coach: 'winking',
};

export function PreparationScreen() {
  const { destination } = useLocalSearchParams<{ destination?: string }>();
  const next = setupDestination(destination);
  const { learningProfileId, profile, user } = useL2();
  const p = useColors();
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const readyProfile = profile?.setupStatus === 'completed' && learningProfileId;
  const [presentationNow] = useState(Date.now);
  const preparation = useQuery(api.domains.learning_profile.preparation_interface.get,
    readyProfile ? { learningProfileId: readyProfile } : 'skip');
  const schedule = useQuery(api.domains.coach_access.availability_interface.getSchedule,
    FEATURES.CALENDAR_GATED_ACCESS_ENABLED && readyProfile ? { learningProfileId: readyProfile, presentationNow } : 'skip');
  const ensure = useMutation(api.domains.learning_profile.preparation_interface.ensure);
  const complete = useMutation(api.domains.learning_profile.preparation_interface.completeWelcome);
  const started = useRef<string | null>(null);
  const lock = useRef(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [beatIndex, setBeatIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [dressed, setDressed] = useState(false);
  const progress = useSharedValue(0);
  const celebration = useSharedValue(0);
  const [statusLine, setStatusLine] = useState(0);
  const aura = useAnimatedStyle(() => ({
    opacity: 0.08 + progress.get() * 0.0014,
    transform: [{ scale: 1.15 - progress.get() * 0.0015 }],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: Math.sin(celebration.get() * Math.PI) * 0.65,
    transform: [{ scale: 0.65 + celebration.get() * 0.65 }],
  }));
  useEffect(() => {
    if (!revealed) return;
    if (reducedMotion) {
      setDressed(true);
      return;
    }
    const timer = setTimeout(() => {
      setDressed(true);
      celebration.set(withTiming(1, { ...motionTiming('ui'), duration: 1200 }));
    }, 550);
    return () => clearTimeout(timer);
  }, [celebration, reducedMotion, revealed]);
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.get()}%` }));

  const plan = useMemo(() => {
    if (!profile) return undefined;
    const initial = buildGettingReadyPlan({
      displayName: user?.displayName ?? '',
      birthYear: user?.birthYear ?? 0,
      learningLanguage: profile.learningLanguage,
      proficiencyLevel: profile.proficiencyLevel,
      interestAreas: profile.interestAreas,
      interests: profile.interests,
      coachStyle: profile.coachStyle,
      desiredLanguageSelf: profile.desiredLanguageSelf,
      trainingRhythm: profile.trainingRhythm,
      exposureChannels: profile.exposureChannels,
      coachDaysPerWeek: schedule?.schedule ? new Set(schedule.schedule.weeklySlots.map(slot => slot.weekday)).size : null,
      preparedTerms: preparation?.terms.length ? preparation.terms : undefined,
      preparedReadingTitles: preparation?.readings.map(item => item.title),
    });
    if (FEATURES.DAILY_DELIVERY_ENABLED) return initial;
    return {
      ...initial,
      activities: initial.activities.filter(activity => activity.icon !== 'reading'),
      beats: initial.beats.filter(beat => beat.id === 'terms' || beat.id === 'plan').map(beat =>
        beat.id === 'plan' ? {
          ...beat,
          label: 'Preparing your first plan',
          shortLabel: 'Your first plan',
          narrative: 'I’m putting together a few useful activities to get you started.',
          durationMs: 700,
        } : { ...beat, durationMs: 800 }),
    };
  }, [preparation, profile, schedule, user]);

  useEffect(() => {
    if (!readyProfile || preparation?.status !== 'selected' || started.current === readyProfile) return;
    started.current = readyProfile;
    void ensure({ learningProfileId: readyProfile }).catch(reason => {
      console.error('Learning Profile preparation could not begin:', reason);
      setError('Could not begin preparing your Learning Profile. Please try again.');
    });
  }, [readyProfile, ensure, preparation?.status]);

  const beat = plan && plan.beats[beatIndex];
  const duration = beat ? beat.durationMs : 0;
  const statusCount = beat ? beat.statusLines.length : 0;
  useEffect(() => {
    if (statusCount < 2 || revealed) return;
    const timer = setInterval(() => setStatusLine(line => line + 1), 2500);
    return () => clearInterval(timer);
  }, [revealed, statusCount]);
  const status = preparation?.status;
  const preparationError = preparation?.error;
  useEffect(() => {
    if (status === 'failed' && preparationError) console.error('Learning Profile preparation failed:', preparationError);
  }, [status, preparationError]);
  const shouldAdvance = !!beat && !revealed && !error && status !== 'failed' && (
    beat.id === 'listen'
    || (beat.id === 'terms' && (Boolean(preparation?.terms.length) || status === 'ready'))
    || (beat.id === 'reading' && (status === 'preparing_plan' || status === 'ready'))
    || ((beat.id === 'plan' || beat.id === 'coach') && status === 'ready')
  );
  const beatCount = plan ? plan.beats.length : 0;

  const awaitingWelcome = Boolean(preparation && !preparation.welcomeCompleted);
  useEffect(() => {
    if (!readyProfile || !awaitingWelcome) return;
    createWideEvent('getting_ready_view').set('learning_profile.id', readyProfile).success().emit();
  }, [awaitingWelcome, readyProfile]);

  useEffect(() => {
    if (!duration || !shouldAdvance) return;
    const timer = setTimeout(() => {
      if (beatIndex === beatCount - 1) {
        setRevealed(true);
        play('hero.milestone');
        createWideEvent('getting_ready_reveal').set('learning_profile.id', readyProfile || '').success().emit();
      } else {
        setStatusLine(0);
        setBeatIndex(index => index + 1);
        play('overlay.expand');
      }
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, beatIndex, beatCount, play, readyProfile, shouldAdvance]);

  useEffect(() => {
    if (!beatCount) return;
    const base = 100 * beatIndex / beatCount;
    progress.set(revealed ? 100 : base);
    if (shouldAdvance && !reducedMotion) {
      progress.set(withTiming(100 * (beatIndex + 0.85) / beatCount, {
        duration, reduceMotion: ReduceMotion.System,
      }));
    }
  }, [duration, beatCount, beatIndex, progress, reducedMotion, revealed, shouldAdvance]);

  if (!readyProfile) return <Redirect href={{ pathname: '/onboarding', params: { destination: String(next) } }} />;
  if (preparation === undefined || (FEATURES.CALENDAR_GATED_ACCESS_ENABLED && schedule === undefined)) return <Waiting label="Preparing your first day…" />;
  if (!preparation || preparation.welcomeCompleted) return <Redirect href={next} />;
  if (!plan || !beat) return <Waiting label="Preparing your first day…" />;

  async function retry(id: NonNullable<typeof learningProfileId>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await ensure({ learningProfileId: id, retry: true });
      setError('');
    } catch (reason) {
      console.error('Learning Profile preparation retry failed:', reason);
      setError('Could not restart preparation. Please try again.');
    } finally { lock.current = false; setBusy(false); }
  }

  async function continueSetup(id: NonNullable<typeof learningProfileId>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await complete({ learningProfileId: id });
      createWideEvent('getting_ready_first_action').set('learning_profile.id', id)
        .set('getting_ready.destination', String(next)).success().emit();
      router.replace(next);
    } catch (reason) {
      console.error('Learning Profile welcome could not finish:', reason);
      play('notification.error');
      setError('Could not finish your personalized setup. Please try again.');
    } finally { lock.current = false; setBusy(false); }
  }

  const name = plan.learnerName.trim().split(/\s+/)[0];
  const headline = revealed ? `${name ? `${name}, your` : 'Your'} ${plan.languageLabel} is ready.`
    : name ? `Give me a minute, ${name}.` : 'Give me a minute.';
  const failed = !revealed && (status === 'failed' || error !== '');

  return <View style={[styles.fill, { backgroundColor: p.background }]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, aura]}>
      {plan.dressing.flag.map((color, index) => <View key={index} style={[styles.aura,
        { backgroundColor: color, top: index * 180 - 80, [index % 2 ? 'right' : 'left']: -140 }]} />)}
    </Animated.View>
    <View style={[styles.header, { borderBottomColor: p.border }]}>
      <Label variant="caption" style={styles.strong}>{revealed ? `Your ${plan.languageLabel} is ready` : `Setting up your ${plan.languageLabel}`}</Label>
    </View>
    <View accessibilityRole="progressbar" accessibilityLabel="Preparing your Learning Profile"
      accessibilityValue={{ min: 0, max: beatCount, now: revealed ? beatCount : beatIndex + 1, text: revealed ? 'Ready' : beat.label }}
      style={{ height: 3, backgroundColor: p.mutedSurface }}>
      <Animated.View style={[{ height: '100%', backgroundColor: plan.dressing.flag[0] }, progressStyle]} />
    </View>

    <ScrollView key={revealed ? 'ready' : 'preparing'} style={styles.fill} contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled">
      <Animated.View key={revealed ? 'revealed' : beat.id} entering={reducedMotion ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out)}
        exiting={reducedMotion ? undefined : FadeOut.duration(motionDuration.press).easing(motionEasing.out)} style={styles.stage}>
        {dressed && <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: plan.dressing.flag[0] }, ring]} />}
        <PreparationFace expression={revealed ? 'excited' : expressions[beat.id]} size={revealed ? 128 : 104}
          colors={dressed ? plan.dressing.face : undefined}
          accessory={dressed ? plan.dressing.accessory : undefined} />
        <Label variant="title" style={styles.center}>{headline}</Label>
        {revealed && <Animated.View entering={reducedMotion ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out).delay(180)}>
          <Label color={p.accent} variant="heading" style={styles.center}>{plan.dressing.greeting.text}</Label>
          <Label variant="caption" style={styles.center}>{plan.dressing.greeting.gloss}</Label>
        </Animated.View>}
        {!revealed && <Label variant="muted" style={styles.center} accessibilityLiveRegion="polite">{beat.narrative}</Label>}
      </Animated.View>

      {revealed ? null : <Animated.View key={`${beat.id}-detail`} entering={reducedMotion ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out).delay(100)}
        style={{ gap: 14 }}>
        {beat.id === 'listen' && <View style={styles.chips}>
          {plan.echoChips.map(chip => <Label key={chip.label} variant="caption" style={[styles.chip, { borderColor: p.border }]}>{chip.emoji} {chip.label}</Label>)}
        </View>}
        <PreparationPreview plan={plan} beatIndex={beatIndex}
          termCount={preparation.terms.length} readingReady={preparation.readings.length > 0} failed={failed} />
        {!failed && <Animated.View key={statusLine} entering={reducedMotion ? undefined : FadeIn.duration(motionDuration.fast).easing(motionEasing.out)}>
          <Label variant="caption" style={styles.center}>{beat.statusLines[statusLine % statusCount]}</Label>
        </Animated.View>}
      </Animated.View>}
    </ScrollView>

    {(revealed || failed) && <Animated.View entering={revealed && !reducedMotion ? FadeInUp.duration(motionDuration.surface).easing(motionEasing.out).delay(450) : undefined} style={[styles.footer, { borderColor: p.border }]}>
      {!!(error || failed) && <Label color={p.danger} accessibilityLiveRegion="assertive" variant="caption">
        {error || preparationFailureMessage(plan.languageLabel)}
      </Label>}
      <Button label={revealed ? (busy ? 'Opening Home…' : 'Start') : (busy ? 'Retrying…' : 'Try again')}
        disabled={busy} onPress={() => { void (revealed ? continueSetup(readyProfile) : retry(readyProfile)); }} />
    </Animated.View>}
  </View>;
}

function PreparationPreview({ plan, beatIndex, termCount, readingReady, failed }: {
  plan: GettingReadyPlan;
  beatIndex: number;
  termCount: number;
  readingReady: boolean;
  failed: boolean;
}) {
  const p = useColors();
  const play = useInteractionSound();
  const reduced = useReducedMotion();
  const [termsFound, setTermsFound] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const ticks = useRef(0);
  const beat = plan.beats[beatIndex];
  const sampleCount = Math.min(termCount, plan.starterTerms.length);
  const title = plan.reading.title;
  const characters = useMemo(() => Array.from(title), [title]);

  useEffect(() => {
    if (beat.id !== 'terms' || !termCount || reduced || failed) return;
    const started = Date.now();
    const duration = Math.max(1, beat.durationMs - 800);
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / duration);
      const found = Math.round((1 - (1 - progress) ** 2) * termCount);
      setTermsFound(found);
      const visible = Math.floor(found / termCount * sampleCount);
      if (visible > ticks.current) {
        ticks.current = visible;
        play('interaction.subtle');
      }
      if (progress === 1) clearInterval(timer);
    }, 110);
    return () => clearInterval(timer);
  }, [beat.durationMs, beat.id, failed, play, reduced, sampleCount, termCount]);

  useEffect(() => {
    if (beat.id !== 'reading' || !readingReady || reduced || failed) return;
    const started = Date.now();
    const duration = Math.min(3400, Math.max(1, beat.durationMs - 900));
    const timer = setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / duration);
      setTypedChars(Math.round(progress * characters.length));
      if (progress === 1) clearInterval(timer);
    }, 60);
    return () => clearInterval(timer);
  }, [beat.durationMs, beat.id, characters, failed, readingReady, reduced]);

  const found = reduced ? termCount : termsFound;
  const visible = termCount ? Math.floor(found / termCount * sampleCount) : 0;
  const typedTitle = reduced ? title : characters.slice(0, typedChars).join('');
  const readingLabel = plan.reading.count === 1 ? 'Your first reading' : 'Your first readings';

  return <Card>
    <View style={[styles.previewHeader, styles.previewRule, { borderColor: p.border }]}>
      <Label variant="caption" style={styles.eyebrow}>Coming to life</Label>
      <Label variant="caption" style={styles.count}>{FEATURES.DAILY_DELIVERY_ENABLED ? `${Math.max(0, beatIndex - 1)} of 4` : `${beatIndex + 1} of ${plan.beats.length}`}</Label>
    </View>
    {(FEATURES.DAILY_DELIVERY_ENABLED ? beatIndex > 1 : beat.id === 'plan') && <PreviewDone icon={Languages}>{termCount} first words, chosen</PreviewDone>}
    {beatIndex > 2 && <PreviewDone icon={BookOpen}>
      {plan.reading.count === 1 ? `“${title}”, written` : `${plan.reading.count} personalized readings, written`}
    </PreviewDone>}
    {beatIndex > 3 && <PreviewDone icon={CalendarCheck}>Today, planned</PreviewDone>}
    {beat.id === 'listen' && <PreviewLines widths={[70, 90, 50]} />}
    {beat.id === 'terms' && <>
      <View style={styles.previewHeader}>
        <View style={styles.row}><Languages size={17} color={p.accent} /><Label>Your first words</Label></View>
        {!!termCount && <Label variant="caption" style={styles.count}>{found} of {termCount}</Label>}
      </View>
      {termCount > 0 ? <View style={styles.previewChips}>
        {plan.starterTerms.slice(0, visible).map(item => <Animated.View key={item.term}
          entering={reduced ? undefined : FadeInUp.duration(motionDuration.ui).easing(motionEasing.out)}>
          <Label variant="caption" style={[styles.chip, { borderColor: p.border }]}>{item.term} · {item.meaning}</Label>
        </Animated.View>)}
      </View> : <PreviewLines widths={[64, 83, 51]} />}
    </>}
    {beat.id === 'reading' && <>
      <View style={styles.row}><BookOpen size={17} color={p.accent} /><Label>{readingLabel}</Label></View>
      {readingReady ? <View style={[styles.previewPanel, { backgroundColor: p.mutedSurface }]}>
        <Text accessibilityLabel={title} style={{ color: p.text, fontFamily: 'Inter-SemiBold' }}>
          “{typedTitle || '…'}{typedTitle === title ? '”' : '▏'}
        </Text>
        {typedTitle === title && plan.reading.titles.slice(1).map((item, index) => <Label key={`${index}:${item}`}>“{item}”</Label>)}
        <Label variant="caption">{plan.reading.minutes} min · {plan.levelLabel} · about {plan.reading.topicLabel}</Label>
        <PreviewLines widths={[90, 72, 55]} />
      </View> : <PreviewLines widths={[75, 90, 60]} />}
    </>}
    {beat.id === 'plan' && <>
      <View style={styles.row}><CalendarCheck size={17} color={p.accent} /><Label>{FEATURES.DAILY_DELIVERY_ENABLED ? 'Today’s Activities' : 'Your first plan'}</Label></View>
      {plan.activities.map(({ icon, title, detail }, index) => {
        const Icon = activityIcons[icon];
        return <Animated.View key={icon} entering={reduced ? undefined : FadeInUp.duration(motionDuration.surface).easing(motionEasing.out).delay(300 + index * 550)} style={styles.row}>
          <Icon size={16} color={p.accent} />
          <View style={styles.rowCopy}><Label>{title}</Label><Label variant="caption">{detail}</Label></View>
        </Animated.View>;
      })}
    </>}
    {beat.id === 'coach' && <>
      <View style={styles.row}><MessagesSquare size={17} color={p.accent} /><Label>Your coach</Label></View>
      <View style={styles.row}>
        <View style={[styles.medallion, { backgroundColor: p.accentSoft }]}><Label>{plan.coachEmoji}</Label></View>
        <View style={styles.rowCopy}><Label>{plan.coachStyleTitle}{FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? ` · ${plan.coachDaysLabel}` : ''}</Label><Label variant="caption">{plan.coachTone}</Label></View>
      </View>
      <View style={[styles.previewPanel, { backgroundColor: p.accentSurface }]}>
        <Label accessibilityLanguage={plan.languageCode}>“{plan.dressing.greeting.text}”</Label>
        <Label variant="caption">{plan.dressing.greeting.gloss}</Label>
      </View>
    </>}
  </Card>;
}

function PreviewDone({ icon: Icon, children }: { icon: typeof BookOpen; children: ReactNode }) {
  const p = useColors();
  return <View style={styles.row}>
    <Icon color={p.accent} size={16} />
    <Label variant="caption" style={styles.rowCopy}>{children}</Label>
    <Check color={p.success} size={16} accessibilityLabel="Ready" />
  </View>;
}

function PreviewLines({ widths }: { widths: number[] }) {
  const p = useColors();
  return <View style={styles.previewLines} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {widths.map(width => <View key={width} style={{ width: `${width}%`, height: 5, borderRadius: 3, backgroundColor: p.border }} />)}
  </View>;
}

const styles = StyleSheet.create({
  strong: { fontFamily: 'Inter-SemiBold' },
  eyebrow: { fontFamily: 'Inter-SemiBold', letterSpacing: 1.9 },
  count: { fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'] },
  fill: { flex: 1, minHeight: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: uiLayout.mobileGutter, minHeight: 51, borderBottomWidth: StyleSheet.hairlineWidth },
  content: { width: '100%', maxWidth: 544, alignSelf: 'center', padding: uiLayout.mobileGutter, paddingTop: 22, gap: 14 },
  stage: { alignItems: 'center', gap: 10 },
  center: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderRadius: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  rowCopy: { flex: 1, minWidth: 0 },
  medallion: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  aura: { position: 'absolute', width: 300, height: 300, borderRadius: 150 },
  ring: { position: 'absolute', top: -44, width: 224, height: 224, borderRadius: 112, borderWidth: 2 },
  previewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  previewRule: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 8 },
  previewPanel: { borderRadius: 12, padding: 12, gap: 5 },
  previewChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  previewLines: { gap: 6, paddingVertical: 4 },
  footer: { width: '100%', maxWidth: 544, alignSelf: 'center', borderTopWidth: StyleSheet.hairlineWidth, padding: uiLayout.mobileGutter, gap: 8 },
});
