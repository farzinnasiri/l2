import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { BookOpen, BrainCircuit, Brain, ChevronRight, Footprints, Images, MessageSquareText } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { CollectionHeader, CollectionPaper } from '@/components/collection-header';
import { Button, Card, Label, Waiting, useColors } from '@/components/ui';
import { startAllowed, structuredEnabled, type StructuredMode } from '@/domains/coaching/structured-model';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { uiLayout } from '@/theme/layout';
import { radius, space, useLayoutClass } from '@/theme/tokens';
import { FEATURES } from '@l2/constants/features';
import { resolveAdaptivePhrase } from '@l2/domains/learning-profile/adaptive-copy';
import { EverydayJourneyCard } from '@/domains/vocabulary/everyday-journey-card';
import { useLearningDate } from '@/domains/learning-plan/use-learning-clock';
import { ChallengeList } from './practice-challenges';

/** Each mode keeps the colour it has everywhere else in L2. */
const MODES = [
  { mode: 'reading_lab', label: 'Reading Lab', descriptionId: 'practice.writeReading', Icon: BookOpen, ink: '#1976c6', tint: '#eff6ff' },
  { mode: 'roleplay', label: 'Roleplay', descriptionId: 'practice.actOutScene', Icon: MessageSquareText, ink: '#14945b', tint: '#ecfdf5' },
  { mode: 'guided_learning', label: 'Learn with L2', descriptionId: 'practice.buildSkill', Icon: BrainCircuit, ink: '#7645cf', tint: '#f5f0ff' },
  { mode: 'scene_description', label: 'Describe a scene', detail: 'Turn what you notice into language.', Icon: Images, ink: '#dd7227', tint: '#fff4ea' },
] as const;

/**
 * The Practice tab: the challenges to lock in to, then free practice.
 * Today's plan lives in Plan.
 */
export function PracticeTab() {
  const { profile, learningProfileId } = useL2();
  const [now] = useState(Date.now);
  const availability = useQuery(api.domains.coach_access.availability_interface.getStatus,
    learningProfileId ? { learningProfileId, presentationNow: now } : 'skip');
  if (!profile || !learningProfileId) return <Waiting label="Opening Practice…" />;
  return <View style={styles.screen}>
    <CollectionPaper />
    <CollectionHeader title="Practice" />
    <ScrollView style={styles.screen} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
      <View style={styles.lane}>
        {FEATURES.REAL_WORLD_CHALLENGES_ENABLED && <Section title="Lock in">
          <ChallengeList learningProfileId={learningProfileId} />
        </Section>}
        <Section title="Free practice">
          <Review />
          <Modes profile={profile} availability={availability} />
          {FEATURES.EVERYDAY_1000_ENABLED && <EverydayJourney learningProfileId={learningProfileId} />}
        </Section>
      </View>
    </ScrollView>
  </View>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}>
    <Label variant="caption" style={styles.sectionTitle}>{title}</Label>
    {children}
  </View>;
}

function EverydayJourney({ learningProfileId }: { learningProfileId: NonNullable<ReturnType<typeof useL2>['learningProfileId']> }) {
  const { localDate } = useLearningDate();
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get, { learningProfileId, localDate });
  return <EverydayJourneyCard journey={journey} learningProfileId={learningProfileId} />;
}

function Review() {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  return <Card variant="elevated" style={styles.review}>
    <View style={styles.reviewRow}>
      <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}><Brain size={22} color={colors.accent} /></View>
      <View style={styles.copy}>
        <Label variant="heading">Review your words</Label>
        <Label variant="caption">Ten words and phrases from your Library</Label>
      </View>
      <Button label="Start" onPress={() => {
        play('navigation.forward');
        router.push({ pathname: '/practice', params: { mode: 'smart', size: '10' } });
      }} />
    </View>
    <Pressable accessibilityRole="button" onPress={() => router.push('/practice')} style={styles.reviewMore}>
      <Label variant="caption" color={colors.accent} style={styles.strong}>Choose a different review</Label>
      <ChevronRight size={14} color={colors.accent} />
    </Pressable>
  </Card>;
}

type Tile = { key: string; label: string; detail: string; Icon: typeof BookOpen; ink: string; tint: string; onPress?: () => void };

function Modes({ profile, availability }: {
  profile: NonNullable<ReturnType<typeof useL2>['profile']>;
  availability: Parameters<typeof startAllowed>[1];
}) {
  const router = useRouter();
  const colors = useColors();
  const play = useInteractionSound();
  const { wide } = useLayoutClass();
  // Until availability loads, tiles read normally instead of flashing "Not available".
  const loading = availability === undefined;
  const open = (mode: StructuredMode | 'reading_lab') => {
    play('navigation.forward');
    router.push(mode === 'reading_lab'
      ? { pathname: '/chat', params: { readingLab: '1', fromHome: '1' } }
      : { pathname: '/chat', params: { mode, fromHome: '1' } });
  };
  const tiles: Tile[] = MODES.map(option => {
    const allowed = option.mode === 'reading_lab' ? availability?.capabilities.reading_lab_start.allowed === true
      : structuredEnabled(option.mode, profile) && startAllowed(option.mode, availability);
    const detail = option.mode === 'roleplay' && FEATURES.PRACTICE_CALLS_ENABLED ? 'Calls, texts and face to face.'
      : 'descriptionId' in option ? resolveAdaptivePhrase(option.descriptionId, profile.learningLanguage, profile.proficiencyLevel).text
        : option.detail;
    return { key: option.mode, label: option.label, Icon: option.Icon, ink: option.ink, tint: option.tint,
      detail, onPress: allowed ? () => open(option.mode) : undefined };
  });
  if (FEATURES.LIFE_EPISODE_ENABLED && profile.learningLanguage === 'it') tiles.push({
    key: 'life', label: 'Borgo delle Tessere', detail: 'Walk the neighborhood and talk with the people who live there.',
    Icon: Footprints, ink: '#826444', tint: '#f3ebdd', onPress: () => router.push('/life'),
  });
  return <View style={styles.modes}>
    {tiles.map(({ key, label, detail, Icon, ink, tint, onPress }) =>
      <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${label}. ${detail}`} disabled={!onPress} onPress={onPress}
        style={({ pressed }) => [styles.mode, wide && styles.modeWide, {
          backgroundColor: pressed ? colors.accentSurface : colors.card, borderColor: colors.border, opacity: onPress || loading ? 1 : .5,
        }]}>
        <View style={[styles.modeIcon, { backgroundColor: colors.dark ? ink + '2e' : tint }]}>
          <Icon size={20} strokeWidth={1.8} color={colors.dark ? tint : ink} />
        </View>
        <View style={styles.copy}>
          <Label style={styles.strong}>{label}</Label>
          <Label variant="caption" numberOfLines={2}>{onPress || loading ? detail : 'Not available right now'}</Label>
        </View>
      </Pressable>)}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: uiLayout.mobileGutter, paddingBottom: space.xxl },
  lane: { width: '100%', maxWidth: uiLayout.collectionWidth - 2 * uiLayout.mobileGutter, alignSelf: 'center', gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { fontFamily: 'Inter-SemiBold', paddingHorizontal: space.xs },
  review: { gap: space.md },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  reviewMore: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' },
  icon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  strong: { fontFamily: 'Inter-SemiBold' },
  modes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  mode: { flexBasis: '47%', flexGrow: 1, minHeight: 124, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg,
    padding: space.md, gap: space.md, justifyContent: 'space-between' },
  // Three a row; a short last row keeps the same tile width.
  modeWide: { flexBasis: '30%', maxWidth: '32.5%' },
  modeIcon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
