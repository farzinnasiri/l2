import { useMutation, useQuery } from 'convex/react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { destinationById, minutesInWords, monthInWords } from '@shared/learning-profile/goal';
import { interestSubjects, subjectInSentence } from '@shared/learning-profile/interest_catalog';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { levelName, overallLevelScore } from '@shared/learning-profile/learner_level';
import { createWideEvent } from '@shared/observability/wide-events';
import { Waiting } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { haptic } from '@/platform/haptics';
import { enablePush, pushPermission } from '@/platform/notifications/push';
import { useL2 } from '@/shell/l2-provider';
import { setupDestination } from '@/shell/return-destination';
import { LANGUAGE_DRESSING } from './language-dressing';
import { SpeakingL2 } from './setup/speaking-l2';
import { SetupPage, SetupStage, useStage, useStageColors } from './setup/stage';

const WORD_TIME = 1500;
const WORDS_BEFORE_READY = 3;

export function PreparationScreen() {
  const { destination } = useLocalSearchParams<{ destination?: string }>();
  const next = setupDestination(destination);
  const { learningProfileId, profile } = useL2();
  const readyProfile = profile?.setupStatus === 'completed' && learningProfileId;
  const preparation = useQuery(api.domains.learning_profile.preparation_interface.get,
    readyProfile ? { learningProfileId: readyProfile } : 'skip');
  if (!readyProfile || !profile) return <Redirect href={{ pathname: '/onboarding', params: { destination: String(next) } }} />;
  if (preparation === undefined) return <Waiting label="Preparing your first day…" />;
  if (!preparation || preparation.welcomeCompleted) return <Redirect href={next} />;
  return <SetupStage first="mint">
    <Preparing profile={profile} preparation={preparation} onStart={() => router.replace(next)} destination={String(next)} />
  </SetupStage>;
}

function Preparing({ profile, preparation, onStart, destination }: {
  profile: NonNullable<ReturnType<typeof useL2>['profile']>;
  preparation: { status: string; terms: { term: string; meaning: string }[] };
  onStart: () => void; destination: string;
}) {
  const { user } = useL2();
  const { go } = useStage();
  const play = useInteractionSound();
  const ensure = useMutation(api.domains.learning_profile.preparation_interface.ensure);
  const complete = useMutation(api.domains.learning_profile.preparation_interface.completeWelcome);
  const register = useMutation(api.domains.notifications.interface.registerDevice);
  const { learningProfileId } = profile;
  const { status, terms } = preparation;
  const [shown, setShown] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [askable, setAskable] = useState(false);
  const [asking, setAsking] = useState(false);
  const started = useRef(false);
  const ready = status === 'ready' && shown >= Math.min(WORDS_BEFORE_READY, terms.length);
  const failed = status === 'failed';
  const waiting = !ready && !failed;

  useEffect(() => {
    createWideEvent('getting_ready_view').set('learning_profile.id', learningProfileId).success().emit();
  }, [learningProfileId]);
  useEffect(() => {
    void pushPermission().then(permission => setAskable(permission === 'undetermined'));
  }, []);
  useEffect(() => {
    if (status !== 'selected' || started.current) return;
    started.current = true;
    ensure({ learningProfileId }).catch(() => setError('I couldn’t get started. Check your connection and try again.'));
  }, [ensure, learningProfileId, status]);
  useEffect(() => {
    if (!waiting || !terms.length) return;
    const timer = setTimeout(() => setShown(count => count + 1), shown ? WORD_TIME : 0);
    return () => clearTimeout(timer);
  }, [shown, terms.length, waiting]);
  useEffect(() => {
    if (!ready) return;
    play('hero.milestone');
    haptic('success');
    createWideEvent('getting_ready_reveal').set('learning_profile.id', learningProfileId).success().emit();
  }, [learningProfileId, play, ready]);

  async function run(work: () => Promise<unknown>, failure: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    try { await work(); } catch {
      play('notification.error');
      setError(failure);
    } finally { setBusy(false); }
  }
  const retry = () => void run(() => ensure({ learningProfileId, retry: true }), 'That didn’t work. Check your connection and try again.');
  const start = (messages = false) => void run(async () => {
    if (messages) await enablePush(register).catch(() => undefined);
    await complete({ learningProfileId });
    createWideEvent('getting_ready_first_action').set('learning_profile.id', learningProfileId)
      .set('getting_ready.destination', destination).success().emit();
    onStart();
  }, 'I couldn’t open your first day. Try again.');

  const language = LANGUAGES[profile.learningLanguage].label;
  const dressing = LANGUAGE_DRESSING[profile.learningLanguage];
  const name = user?.displayName && user.displayName !== 'Learner' ? user.displayName.trim().split(/\s+/)[0] : '';
  const word = waiting && shown ? terms[(shown - 1) % terms.length] : undefined;
  if (asking) return <SetupPage field="peach" title="Want me to message you when you’ve been away?"
    note="Once a day at most. You can answer right from the notification." error={error}
    aside={{ label: 'Not now', onPress: () => start() }}
    action={{ label: 'Yes, message me', onPress: () => start(true), disabled: busy }}>
    <SpeakingL2 says={dressing.nudge.text} translation={dressing.nudge.gloss} language={profile.learningLanguage} expression="happy" size={132} dressed={dressing} />
  </SetupPage>;
  return <SetupPage field="mint"
    title={ready ? `Your ${language} is ready${name ? `, ${name}` : ''}` : failed ? 'Your first words didn’t come together' : `Give me a moment${name ? `, ${name}` : ''}`}
    note={ready ? undefined : failed ? 'Everything you told me is saved.' : 'I’m picking your first words.'}
    error={error}
    aside={failed ? { label: 'Start anyway', onPress: () => start() } : undefined}
    action={ready ? { label: askable ? 'Continue' : 'Start', onPress: askable ? () => go(() => setAsking(true)) : () => start(), disabled: busy } : failed || error ? { label: 'Try again', onPress: retry, disabled: busy } : undefined}>
    <SpeakingL2 says={ready ? dressing.greeting.text : word?.term} translation={ready ? dressing.greeting.gloss : word?.meaning}
      language={profile.learningLanguage} expression={ready ? 'excited' : failed ? 'sad' : 'thinking'} size={132} dressed={ready ? dressing : undefined} />
    <Recap profile={profile} />
  </SetupPage>;
}

function listed(items: string[]) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function Recap({ profile }: { profile: NonNullable<ReturnType<typeof useL2>['profile']> }) {
  const c = useStageColors();
  const { goal, level } = profile;
  if (!goal || !level) return null;
  const subjects = interestSubjects(profile.interests).slice(0, 3).map(subjectInSentence);
  const rows = [
    ['Today', levelName(overallLevelScore(level))],
    [monthInWords(goal.targetDate), destinationById(goal.destination).label],
    ['Every day', minutesInWords(goal.minutesPerDay)],
    ['We start with', listed(subjects)],
  ];
  return <View style={[styles.recap, { backgroundColor: c.card }]}>
    {rows.map(([label, value]) => <View key={label} style={styles.row}>
      <Text style={[styles.label, { color: c.cardQuiet }]}>{label}</Text>
      <Text style={[styles.value, { color: c.cardInk }]}>{value}</Text>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  recap: { borderRadius: 26, paddingHorizontal: 20, paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 7 },
  label: { width: 118, fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  value: { flex: 1, fontFamily: 'Inter-Bold', fontSize: 16, lineHeight: 22 },
});
