import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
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
import { resolveAdaptivePhrase } from '@/domains/learning-profile/adaptive-copy';
import { EverydayJourneyCard } from '@/domains/vocabulary/everyday-journey-card';
import { Sheet } from '@/components/sheet';
import { LockInCard, useLockIn } from '@/domains/learning-plan/lock-in-card';
import { haptic } from '@/platform/haptics';
import { MODE_IDENTITY, modeColors, type ModeIdentity } from '@/theme/modes';
import { ChallengeList } from './practice-challenges';

const MODES = (['reading_lab', 'roleplay', 'guided_learning', 'scene_description'] as const).map(mode => ({ mode, ...MODE_IDENTITY[mode] }));
const DESCRIPTIONS = { reading_lab: 'practice.readingMadeForYou', roleplay: 'practice.actOutScene', guided_learning: 'practice.buildSkill' } as const;

export function PracticeTab() {
  const { profile, learningProfileId } = useL2();
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus,
    learningProfileId ? { learningProfileId } : 'skip');
  if (!profile || !learningProfileId) return <Waiting label="Opening Practice…" />;
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Practice" width={WIDE_LANE} />
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.lane}>
        <View style={styles.words}>
          <Review />
          <EverydayJourney learningProfileId={learningProfileId} />
        </View>
        <Section title="Ways to practise"><Modes profile={profile} availability={availability} /></Section>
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

/** Challenges live here on every platform: the active one, or a few to choose from. */
function Challenges({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const colors = useColors();
  const { wide } = useLayoutClass();
  const lockIn = useLockIn(learningProfileId);
  const [browsing, setBrowsing] = useState(false);
  if (lockIn === undefined) return null;
  const active = lockIn?.status === 'active';
  return <Section title="Challenges" action={<Pressable accessibilityRole="button" hitSlop={8} onPress={() => setBrowsing(true)}>
    <Label color={colors.accent} style={styles.strong}>See all</Label>
  </Pressable>}>
    {lockIn && <LockInCard learningProfileId={learningProfileId} lockIn={lockIn} compact={!wide} onChooseChallenge={() => setBrowsing(true)} />}
    {!active && <ChallengeList learningProfileId={learningProfileId} limit={3} onSeeAll={() => setBrowsing(true)} />}
    <Sheet open={browsing} title="Challenges" variant="adaptive" maxWidth={640} onClose={() => setBrowsing(false)}>
      <ChallengeList learningProfileId={learningProfileId} onDone={() => setBrowsing(false)} />
    </Sheet>
  </Section>;
}

function EverydayJourney({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get, { learningProfileId });
  return <EverydayJourneyCard journey={journey} learningProfileId={learningProfileId} style={[styles.wordsCard, styles.journey]} />;
}

function Review() {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const ink = colors.dark ? colors.card : '#12171d';
  return <View style={[styles.review, styles.wordsCard, { backgroundColor: ink, borderColor: colors.dark ? colors.border : ink }]}>
    <Label variant="caption" color="#9ca2a9" style={styles.strong}>Word review</Label>
    <Label variant="title" color="#ffffff" style={styles.reviewTitle}>Review your words</Label>
    <Label color="#b6bcc3">Ten from your Library, the ones slipping first.</Label>
    <View style={styles.reviewRow}>
      <Pressable accessibilityRole="button" onPress={() => { haptic('light'); router.push('/practice'); }} hitSlop={6}
        style={styles.reviewMore}>
        <Label variant="caption" color="#d4d8de" style={styles.strong}>Other reviews</Label>
        <ChevronRight size={14} color="#d4d8de" />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Start word review" onPress={() => {
        play('navigation.forward');
        haptic('light');
        router.push({ pathname: '/practice', params: { mode: 'smart', size: '10' } });
      }} style={({ pressed }) => [styles.reviewStart, { transform: [{ scale: pressed ? .97 : 1 }] }]}>
        <Label color="#0d1013" style={styles.reviewStartLabel}>Start</Label>
      </Pressable>
    </View>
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
  const tiles: Tile[] = MODES.map(option => {
    const allowed = option.mode === 'reading_lab' ? availability?.capabilities.reading_lab_start.allowed === true
      : structuredEnabled(option.mode, profile) && startAllowed(option.mode, availability);
    const detail = option.mode === 'roleplay' ? 'Calls, texts, in person.'
      : option.mode === 'scene_description' ? 'Say what you see.'
        : resolveAdaptivePhrase(DESCRIPTIONS[option.mode], profile.learningLanguage, profile.proficiencyLevel).text;
    return { key: option.mode, identity: option, detail, onPress: allowed ? () => open(option.mode) : undefined };
  });
  if (profile.learningLanguage === 'it') tiles.push({
    key: 'life', identity: { ...MODE_IDENTITY.life, label: 'Borgo delle Tessere' }, detail: 'Talk with the neighbours.',
    onPress: () => { haptic('light'); router.push('/life'); },
  });
  if (!wide) return <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.border }]}>
    {tiles.map(({ key, identity, detail, onPress }, index) => {
      const mode = modeColors(identity, colors.dark);
      const Icon = identity.Icon;
      return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${identity.label}. ${detail}`} disabled={!onPress} onPress={onPress}
        style={({ pressed }) => [styles.listRow, { backgroundColor: pressed ? colors.mutedSurface : undefined, opacity: onPress || loading ? 1 : .5 }]}>
        <View style={[styles.token, { backgroundColor: mode.surface }]}><Icon size={22} strokeWidth={1.9} color={mode.ink} /></View>
        <View style={[styles.copy, styles.listCopy, index > 0 && { borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth }]}>
          <View style={styles.copy}>
            <Label style={styles.modeTitle}>{identity.label}</Label>
            <Label variant="caption" numberOfLines={1}>{onPress || loading ? detail : 'Not available right now'}</Label>
          </View>
          <ChevronRight size={16} color={colors.muted} />
        </View>
      </Pressable>;
    })}
  </View>;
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
          <Label variant="caption" numberOfLines={1}>{onPress || loading ? detail : 'Not available right now'}</Label>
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
  reviewStart: { minHeight: 44, paddingHorizontal: 24, borderRadius: radius.pill, backgroundColor: '#fdffff', alignItems: 'center', justifyContent: 'center' },
  reviewStartLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  journey: { borderRadius: radius.sheet, padding: space.lg + 2 },
  list: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg },
  listCopy: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 64, paddingRight: space.lg, paddingVertical: space.sm },
  token: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, alignItems: 'stretch' },
  wordsCard: { flexGrow: 1, flexBasis: 320 },
  review: { gap: space.xs, borderWidth: 1, borderRadius: radius.sheet, padding: space.lg + 2,
    boxShadow: '0 2px 4px #0d101314, 0 20px 34px -22px #0d1013cc' },
  reviewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, marginTop: space.md },
  reviewMore: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' },
  icon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  strong: { fontFamily: 'Inter-SemiBold' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  mode: { flexBasis: '45%', flexGrow: 1, minHeight: 132, borderWidth: 1, borderRadius: radius.xl,
    padding: space.md, gap: space.md, justifyContent: 'space-between', cursor: 'pointer' } as ViewStyle,
  modeWide: { flexBasis: 0, minHeight: 148 },
  modeLast: { flexBasis: '100%', minHeight: 96 },
  modeIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  modeTitle: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 21 },
});
