import { useMutation } from 'convex/react';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, TextInput } from 'react-native';
import { api } from '@backend/_generated/api';
import { overallLevelScore } from '@shared/learning-profile/learner_level';
import { destinationsAhead, goalMonthRange, type DestinationId, type PassiveSourceId, type PriorityId } from '@shared/learning-profile/goal';
import { isLanguageCode, LANGUAGE_CODES, LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { chosenLandingLanguage } from '@/components/landing-page/landing-language';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { localDateContext } from '@/platform/local-date';
import { useL2 } from '@/shell/l2-provider';
import { setupDestination } from '@/shell/return-destination';
import { LANGUAGE_DRESSING } from './language-dressing';
import { clearLanguageSetupReturn, languageSetupReturn } from './language-setup-return';
import { GoalStep } from './setup/goal-step';
import { InterestsStep } from './setup/interests-step';
import { LevelStep } from './setup/level-step';
import { SpeakingL2 } from './setup/speaking-l2';
import { ChoiceCard, Choices, SetupPage, SetupStage, useStage, useStageColors } from './setup/stage';
import { suggestedMonths, WhenStep } from './setup/when-step';

type Step = 'language' | 'name' | 'level' | 'interests' | 'goal' | 'when';

export function OnboardingScreen() {
  const { profile, profiles } = useL2();
  const { returnTo, destination } = useLocalSearchParams<{ returnTo?: string; destination?: string }>();
  const [sealing, setSealing] = useState(false);
  const [storedReturn] = useState(languageSetupReturn);
  const welcome = { pathname: '/welcome', params: { destination: String(setupDestination(destination)) } } as const;
  if (!sealing && profile?.setupStatus === 'completed') return <Redirect href={welcome} />;
  const completed = profiles.filter(item => item.setupStatus === 'completed');
  const returnLanguage = [returnTo, storedReturn].find((candidate): candidate is LanguageCode =>
    typeof candidate === 'string' && isLanguageCode(candidate) &&
    completed.some(item => item.learningLanguage === candidate)) ?? completed[0]?.learningLanguage;
  return <SetupStage first="sky">
    <Setup returnLanguage={returnLanguage} setSealing={setSealing} onSealed={() => router.replace(welcome)} />
  </SetupStage>;
}

function knownName(displayName: string | undefined) {
  return displayName && displayName !== 'Learner' && !displayName.includes('@') ? displayName : '';
}

function Setup({ returnLanguage, setSealing, onSealed }: {
  returnLanguage?: LanguageCode; setSealing: (sealing: boolean) => void; onSealed: () => void;
}) {
  const { profile, user, setLearningLanguage } = useL2();
  const { go } = useStage();
  const play = useInteractionSound();
  const saveAccount = useMutation(api.domains.identity.interface.updateProfile);
  const complete = useMutation(api.domains.learning_profile.interface.completeSetup);
  const [name, setName] = useState(knownName(user?.displayName));
  const [language, setLanguage] = useState<LanguageCode | null>(profile?.learningLanguage ?? chosenLandingLanguage());
  const [steps] = useState<Step[]>(() => [
    ...(language ? [] : ['language' as const]), ...(name ? [] : ['name' as const]), 'level', 'interests', 'goal', 'when',
  ]);
  const [index, setIndex] = useState(() => profile?.level ? steps.indexOf('interests') : 0);
  const [interests, setInterests] = useState(profile?.interests ?? []);
  const [destination, setDestination] = useState<DestinationId | null>(null);
  const [priorities, setPriorities] = useState<PriorityId[]>([]);
  const [passive, setPassive] = useState<PassiveSourceId[]>([]);
  const [months, setMonths] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const step = steps[index];
  const progress = { step: index + 1, total: steps.length };
  const level = profile?.level;

  async function ensureProfile() {
    if (profile && profile.learningLanguage === language) return profile.learningProfileId;
    const chosen = await setLearningLanguage(language!);
    if (!chosen) throw new Error('Learning Profile unavailable');
    return chosen.learningProfileId;
  }

  async function once(work: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await work(); } catch {
      play('notification.error');
      setError(failure);
    } finally { lock.current = false; setBusy(false); }
  }

  const cancel = () => once(async () => {
    if (!await setLearningLanguage(returnLanguage!)) throw new Error('Learning Profile unavailable');
    clearLanguageSetupReturn();
    router.replace('/home');
  }, 'Could not go back to your other language. Try again.');

  const forward = () => go(() => { setError(''); setIndex(index + 1); });
  const back = index > 0 ? () => go(() => { setError(''); setIndex(index - 1); })
    : returnLanguage ? () => void cancel() : undefined;
  const backRef = useRef(back);
  useLayoutEffect(() => { backRef.current = back; });
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current?.();
      return !!backRef.current;
    });
    return () => listener.remove();
  }, []));

  const finish = () => once(async () => {
    setSealing(true);
    try {
      if (name.trim() && name.trim() !== user?.displayName) await saveAccount({ displayName: name.trim() });
      await complete({
        learningProfileId: await ensureProfile(), interests,
        goal: { destination: destination!, priorities, passive, months: months! },
        budgetTimeZone: localDateContext().timeZone,
      });
    } catch (cause) {
      setSealing(false);
      throw cause;
    }
    clearLanguageSetupReturn();
    onSealed();
  }, 'That didn’t save. Check your connection and try again.');

  function chooseDestination(next: DestinationId) {
    setDestination(next);
    const input = { startScore: overallLevelScore(level!), destination: next, language: language! };
    setMonths(suggestedMonths(input));
  }

  if (step === 'language') return <LanguageStep value={language} onChange={setLanguage} progress={progress} onBack={back} onDone={forward} />;
  if (step === 'name') return <NameStep value={name} onChange={setName} progress={progress} onBack={back} onDone={forward} />;
  if (step === 'interests') return <InterestsStep value={interests} onChange={setInterests} progress={progress} onBack={back!} onDone={forward} />;
  if (step === 'goal' && level && language) return <GoalStep language={language} level={level}
    destination={destination && destinationsAhead(level).some(option => option.id === destination) ? destination : null}
    priorities={priorities} onDestination={chooseDestination} onPriorities={setPriorities} progress={progress} onBack={back!} onDone={forward} />;
  if (step === 'when' && level && language && destination && months !== null) {
    const startScore = overallLevelScore(level);
    const { soonest, latest } = goalMonthRange({ startScore, destination, language });
    return <WhenStep language={language} startScore={startScore} destination={destination} months={Math.min(latest, Math.max(soonest, months))}
      passive={passive} onMonths={setMonths} onPassive={setPassive} progress={progress} onBack={back!} onDone={() => void finish()}
      doneLabel={busy ? 'Saving…' : 'Get my first day ready'} busy={busy} error={error} />;
  }
  return <LevelStep language={language ?? 'it'} progress={progress} ensureProfile={ensureProfile} onBack={back} onDone={forward} />;
}

function LanguageStep({ value, onChange, progress, onBack, onDone }: {
  value: LanguageCode | null; onChange: (language: LanguageCode) => void; progress: { step: number; total: number }; onBack?: () => void; onDone: () => void;
}) {
  const dressing = value ? LANGUAGE_DRESSING[value] : undefined;
  return <SetupPage field="sun" title="Which language are we learning?" progress={progress} onBack={onBack}
    action={{ label: 'Continue', onPress: onDone, disabled: !value }}>
    <SpeakingL2 says={dressing?.greeting.text} language={value ?? undefined} expression="happy" size={120} dressed={dressing} />
    <Choices label="Language">
      {LANGUAGE_CODES.map(code => <ChoiceCard key={code} leading={LANGUAGES[code].flag} label={LANGUAGES[code].label}
        selected={value === code} onPress={() => onChange(code)} />)}
    </Choices>
  </SetupPage>;
}

function NameStep({ value, onChange, progress, onBack, onDone }: {
  value: string; onChange: (name: string) => void; progress: { step: number; total: number }; onBack?: () => void; onDone: () => void;
}) {
  const c = useStageColors();
  const ready = !!value.trim();
  return <SetupPage field="rose" title="What should I call you?" progress={progress} onBack={onBack}
    action={{ label: 'Continue', onPress: onDone, disabled: !ready }}>
    <SpeakingL2 says={ready ? `Hi, ${value.trim()}!` : undefined} language="en" expression={ready ? 'excited' : 'happy'} doing={ready ? undefined : 'listening'} />
    <TextInput accessibilityLabel="Your name" placeholder="Your name" placeholderTextColor={c.cardQuiet} autoFocus
      value={value} onChangeText={onChange} autoComplete="given-name" maxLength={60} returnKeyType="next"
      onSubmitEditing={() => { if (ready) onDone(); }}
      style={[styles.name, { backgroundColor: c.card, color: c.cardInk }]} />
  </SetupPage>;
}

const styles = StyleSheet.create({
  name: { height: 66, borderRadius: 22, paddingHorizontal: 20, fontFamily: 'Inter-Bold', fontSize: 20 },
});
