import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { Brain, Route } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import { CollectionHeader, CollectionPaper } from '@/components/collection-header';
import { Label, Waiting, useColors } from '@/components/ui';
import { startAllowed, structuredEnabled, type StructuredMode } from '@/domains/coaching/structured-model';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { uiLayout } from '@/theme/layout';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import { EverydayJourneyCard } from '@/domains/vocabulary/everyday-journey-card';
import { Sheet } from '@/components/sheet';
import { LockInCard, useLockIn } from '@/domains/learning-plan/lock-in-card';
import { haptic } from '@/platform/haptics';
import { MODE_IDENTITY, modeColors, type ModeIdentity } from '@/theme/modes';
import { ChallengeList } from './practice-challenges';
import { PracticeRow, PracticeRows } from './practice-rows';
import { EverydayJourneyStart } from '@/domains/vocabulary/everyday-journey-start';
import { CarryOn } from '@/domains/coaching/carry-on';

const MODES = (['reading_lab', 'roleplay', 'guided_learning', 'scene_description'] as const).map(mode => ({ mode, ...MODE_IDENTITY[mode] }));
const DESCRIPTIONS = {
  reading_lab: 'Something to read at your level', roleplay: 'Calls, texts, in person',
  guided_learning: 'One useful skill at a time', scene_description: 'Say what you see',
} as const;

export function PracticeTab() {
  const { profile, learningProfileId } = useL2();
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus,
    learningProfileId ? { learningProfileId } : 'skip');
  const { wide } = useLayoutClass();
  if (!profile || !learningProfileId) return <Waiting label="Opening Practice…" />;
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Practice" width={WIDE_LANE} />
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.lane}>
        {wide ? <View style={styles.words}>
          <Review />
          <EverydayJourney learningProfileId={learningProfileId} />
        </View> : <CarryOn learningProfileId={learningProfileId} limit={3} />}
        <Section title="Ways to practise"><Modes profile={profile} availability={availability} /></Section>
        {!wide && <Section title="Your words"><Words learningProfileId={learningProfileId} /></Section>}
        <Challenges learningProfileId={learningProfileId} />
      </View>
    </ScrollView>
  </View>;
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <View style={styles.section}>
    <View style={styles.sectionHead}>
      <Label variant="heading" style={styles.sectionTitle}>{title}</Label>
      {action}
    </View>
    {children}
  </View>;
}

function Challenges({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const colors = useColors();
  const { wide } = useLayoutClass();
  const lockIn = useLockIn(learningProfileId);
  const [browsing, setBrowsing] = useState(false);
  const [looking, setLooking] = useState<string>();
  const look = (challengeKey?: string) => { setLooking(challengeKey); setBrowsing(true); };
  if (lockIn === undefined) return null;
  const active = lockIn?.status === 'active';
  return <Section title="Challenges" action={<Pressable accessibilityRole="button" hitSlop={8} onPress={() => look()}>
    <Label color={colors.accent} style={styles.strong}>See all</Label>
  </Pressable>}>
    {lockIn && <LockInCard learningProfileId={learningProfileId} lockIn={lockIn} compact={!wide} onChooseChallenge={() => look()} />}
    {!active && <ChallengeList learningProfileId={learningProfileId} limit={3} rows={!wide} onLook={look} onSeeAll={() => look()} />}
    <Sheet open={browsing} title="Challenges" variant="adaptive" maxWidth={640} onClose={() => setBrowsing(false)}>
      <ChallengeList learningProfileId={learningProfileId} rows={!wide} looking={looking} onLook={setLooking} onDone={() => setBrowsing(false)} />
    </Sheet>
  </Section>;
}

function EverydayJourney({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get, { learningProfileId });
  return <EverydayJourneyCard journey={journey} learningProfileId={learningProfileId} style={[styles.wordsCard, styles.journey]} />;
}

function Words({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const router = useRouter();
  const colors = useColors();
  const [starting, setStarting] = useState(false);
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get, { learningProfileId });
  const review = modeColors({ label: '', Icon: Brain, ink: '#0f7c86', tint: '#e8f7f8' }, colors.dark);
  const everyday = modeColors({ label: '', Icon: Route, ink: '#1976c6', tint: '#eff6ff' }, colors.dark);
  const steps = journey?.policy.stepsPerPriority ?? 0;
  const progress = journey && journey.status !== 'complete' && !journey.canUnlockNext
    ? (journey.activeStep - (journey.completedToday ? 0 : 1)) / steps : undefined;
  const detail = !journey ? 'The words you’ll hear and use most' : journey.status === 'complete' ? 'All 1000 words done'
    : journey.completedToday ? `Today’s step is done · ${journey.activeStep} of ${steps}` : `Next: step ${journey.activeStep} of ${steps}`;
  return <>
    <PracticeRows>
      <PracticeRow first Icon={Brain} mode={review} title="Review your words" detail="The ones you’re about to forget" onPress={() => router.push('/practice')} />
      <PracticeRow Icon={Route} mode={everyday} title="Everyday 1000" detail={detail} progress={progress}
        onPress={journey === undefined ? undefined : () => journey ? router.push({ pathname: '/practice', params: { scope: 'everyday_1000', mode: 'smart' } }) : setStarting(true)} />
    </PracticeRows>
    {journey?.canUnlockNext && <EverydayJourney learningProfileId={learningProfileId} />}
    <EverydayJourneyStart learningProfileId={learningProfileId} open={starting} onClose={() => setStarting(false)} />
  </>;
}

function Review() {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const ink = colors.dark ? colors.card : '#12171d';
  return <View style={[styles.review, styles.wordsCard, { backgroundColor: ink, borderColor: colors.dark ? colors.border : ink }]}>
    <Label variant="caption" color="#9ca2a9" style={styles.strong}>Word review</Label>
    <Label variant="title" color="#ffffff" style={styles.reviewTitle}>Review your words</Label>
    <Label color="#b6bcc3">Choose what to review and how much to practise.</Label>
    <Pressable accessibilityRole="button" accessibilityLabel="Start word review" onPress={() => {
      play('navigation.forward');
      haptic('light');
      router.push('/practice');
    }} style={({ pressed }) => [styles.reviewStart, { transform: [{ scale: pressed ? .97 : 1 }] }]}>
      <Label color="#0d1013" style={styles.reviewStartLabel}>Start</Label>
    </Pressable>
  </View>;
}

type Tile = { key: string; detail: string; identity: ModeIdentity; onPress?: () => void };

function Modes({ profile, availability }: {
  profile: NonNullable<ReturnType<typeof useL2>['profile']>;
  availability: Parameters<typeof startAllowed>[1];
}) {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const { wide } = useLayoutClass();
  const loading = availability === undefined;
  const open = (mode: StructuredMode | 'reading_lab') => {
    play('navigation.forward');
    haptic('light');
    router.push(mode === 'reading_lab'
      ? { pathname: '/chat', params: { readingLab: '1', fromHome: '1' } }
      : { pathname: '/chat', params: { mode, fromHome: '1' } });
  };
  const zone = useQuery(api.domains.zone.interface.invitation, { learningProfileId: profile.learningProfileId });
  const tiles: Tile[] = MODES.map(option => {
    const allowed = option.mode === 'reading_lab' ? availability?.capabilities.reading_lab_start.allowed === true
      : structuredEnabled(option.mode, profile) && startAllowed(option.mode, availability);
    return { key: option.mode, identity: option, detail: DESCRIPTIONS[option.mode], onPress: allowed ? () => open(option.mode) : undefined };
  });
  if (zone) tiles.unshift({
    key: 'zone', identity: MODE_IDENTITY.zone, detail: zone.carryOn ? 'Carry on where you stopped' : 'A short, easy chat with L2',
    onPress: () => { play('navigation.forward'); haptic('light'); router.push('/zone'); },
  });
  if (profile.learningLanguage === 'it') tiles.push({
    key: 'life', identity: { ...MODE_IDENTITY.life, label: 'Borgo delle Tessere' }, detail: 'Talk with the neighbours',
    onPress: () => { haptic('light'); router.push('/life'); },
  });
  if (!wide) return <PracticeRows>
    {tiles.map(({ key, identity, detail, onPress }, index) => <PracticeRow key={key} first={index === 0} Icon={identity.Icon}
      mode={modeColors(identity, colors.dark)} title={identity.label} detail={onPress || loading ? detail : 'Not available right now'}
      dimmed={!onPress && !loading} onPress={onPress} />)}
  </PracticeRows>;
  return <View style={styles.modes}>
    {tiles.map(({ key, identity, detail, onPress }) => {
      const mode = modeColors(identity, colors.dark);
      const Icon = identity.Icon;
      return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${identity.label}. ${detail}`} disabled={!onPress} onPress={onPress}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.mode, styles.modeWide, {
          backgroundColor: mode.surface, borderColor: mode.border, opacity: onPress || loading ? 1 : .5,
          transform: [{ translateY: hovered && onPress ? -2 : 0 }, { scale: pressed ? .98 : 1 }],
        }, lift]}>
        <View style={[styles.modeIcon, { backgroundColor: colors.dark ? mode.border : colors.card }]}>
          <Icon size={24} strokeWidth={1.8} color={mode.ink} />
        </View>
        <View style={styles.copy}>
          <Label style={styles.modeTitle}>{identity.label}</Label>
          <Label variant="caption" numberOfLines={2}>{onPress || loading ? detail : 'Not available right now'}</Label>
        </View>
      </Pressable>;
    })}
  </View>;
}

const WIDE_LANE = 1040;
const lift = { transitionProperty: 'transform', transitionDuration: '160ms' } as ViewStyle;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: uiLayout.mobileGutter, paddingBottom: space.xxl },
  lane: { width: '100%', maxWidth: WIDE_LANE, alignSelf: 'center', gap: space.xl },
  section: { gap: space.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 25, letterSpacing: -0.4 },
  reviewTitle: { fontSize: 28, lineHeight: 34, letterSpacing: -0.7 },
  reviewStart: { alignSelf: 'flex-start', marginTop: space.md, minHeight: 44, paddingHorizontal: 24, borderRadius: radius.pill, backgroundColor: '#fdffff', alignItems: 'center', justifyContent: 'center' },
  reviewStartLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  journey: { borderRadius: radius.sheet, padding: space.lg + 2 },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'stretch' },
  wordsCard: { flexGrow: 1, flexBasis: 320 },
  review: { gap: space.xs, borderWidth: 1, borderRadius: radius.sheet, padding: space.lg + 2,
    boxShadow: '0 2px 4px #0d101314, 0 20px 34px -22px #0d1013cc' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  strong: { fontFamily: 'Inter-SemiBold' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  mode: { flexBasis: '45%', flexGrow: 1, minHeight: 132, borderWidth: 1, borderRadius: radius.xl,
    padding: space.md, gap: space.md, justifyContent: 'space-between', cursor: 'pointer' } as ViewStyle,
  modeWide: { flexBasis: 0, minHeight: 148 },
  modeIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21 },
});
