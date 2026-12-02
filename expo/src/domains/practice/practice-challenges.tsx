import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useNavigation, useRouter } from 'expo-router';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { FEATURES } from '@l2/constants/features';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useLearningDate } from '@/domains/learning-plan/use-learning-clock';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { EverydayJourneyCard } from '@/domains/vocabulary/everyday-journey-card';

type Challenge = FunctionReturnType<typeof api.domains.learning_plan.challenges_interface.listChallenges>['authored'][number];

const channelLabels = {
  call: 'Phone call',
  text_messages: 'Text messages',
  in_person: 'In person',
};

export function challengeProgressLabel(challenge: Challenge) {
  const unit = challenge.kind === 'exchanges' ? 'exchanges' : 'steps';
  return `${challenge.completedSteps} of ${challenge.totalSteps} ${unit}`;
}

/** Challenges in the Practice tab, with Everyday 1000 first. */
export function PracticeChallenges({ learningProfileId, challengeKey }: {
  learningProfileId: Id<'learningProfiles'>;
  challengeKey?: string;
}) {
  const localDate = useLearningDate().localDate;
  const colors = useColors();
  const catalog = useQuery(api.domains.learning_plan.challenges_interface.listChallenges, { learningProfileId });
  const journey = useQuery(api.domains.vocabulary.everyday_journey.get,
    FEATURES.EVERYDAY_1000_ENABLED ? { learningProfileId, localDate } : 'skip');
  const authored = catalog?.authored ?? [];
  const featured = authored.find(challenge => challenge.challengeKey === challengeKey);
  const cardStyle = [styles.card, {
    borderColor: colors.dark ? colors.border : colors.border + '99',
    boxShadow: colors.dark ? '0 4px 20px #00000033' : '0 4px 20px #1118270a',
  }];
  return <>
    {featured && <ChallengeCard key={featured.challengeKey} challenge={featured} learningProfileId={learningProfileId} style={cardStyle} />}
    {FEATURES.EVERYDAY_1000_ENABLED && <EverydayJourneyCard journey={journey} learningProfileId={learningProfileId} style={cardStyle} />}
    {!catalog && <Label variant="muted">Loading challenges…</Label>}
    {authored.filter(challenge => challenge !== featured).map(challenge =>
      <ChallengeCard key={challenge.challengeKey} challenge={challenge} learningProfileId={learningProfileId} style={cardStyle} />)}
    {catalog && !authored.length && !FEATURES.EVERYDAY_1000_ENABLED && <Label variant="muted">No challenges yet.</Label>}
  </>;
}

function ChallengeCard({ challenge, learningProfileId, style }: {
  challenge: Challenge;
  learningProfileId: Id<'learningProfiles'>;
  style: StyleProp<ViewStyle>;
}) {
  const router = useRouter();
  const navigation = useNavigation();
  const colors = useColors();
  const play = useInteractionSound();
  const enroll = useMutation(api.domains.learning_plan.challenges_interface.enrollChallenge);
  const pending = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { status, currentStepChannel } = challenge;

  async function open() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    const event = createWideEvent('learning_activity_progress_check').set('learning_profile.id', learningProfileId)
      .set('challenge.key', challenge.challengeKey).set('challenge.action', status === 'available' ? 'start' : 'continue');
    try {
      const next = status === 'active' ? challenge : await enroll({ learningProfileId, challengeKey: challenge.challengeKey });
      event.success().emit();
      if (next.currentStepKey && mounted.current && navigation.isFocused()) {
        router.push({ pathname: '/chat', params: {
          fromHome: '1', challengeKey: next.challengeKey, challengeEdition: String(next.edition), challengeStep: next.currentStepKey,
        } });
      }
    } catch {
      play('notification.error');
      setError('Couldn’t open this challenge. Try again.');
      event.failure('Challenge launch failed').emit();
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <Card style={style}>
    <View style={styles.header}>
      <Label variant="heading" style={styles.title}>{challenge.title}</Label>
      {currentStepChannel && <Label variant="caption" color={colors.accent}
        style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
        {channelLabels[currentStepChannel]}
      </Label>}
    </View>
    <Label variant="muted">{challenge.subtitle}</Label>
    {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    <View style={styles.footer}>
      <View style={styles.progress}>
        {status === 'active' && !!challenge.currentStepTitle && <Label style={styles.step}>{challenge.currentStepTitle}</Label>}
        <Label variant="caption">{challengeProgressLabel(challenge)}</Label>
      </View>
      {status === 'completed'
        ? <Label variant="caption" color={colors.onSuccessSoft} style={[styles.badge, { backgroundColor: colors.successSoft }]}>Complete</Label>
        : <Button label={busy ? 'Opening…' : status === 'available' ? 'Start' : 'Continue'} variant="secondary"
          style={styles.pill} disabled={busy || !challenge.currentStepKey} onPress={() => { void open(); }} />}
    </View>
  </Card>;
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 20, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  title: { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 22 },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, fontFamily: 'Inter-SemiBold', fontSize: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  progress: { flex: 1, minWidth: 0, gap: 2 },
  step: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  pill: { borderRadius: 999, minHeight: 36, paddingHorizontal: 14, paddingVertical: 6 },
});
