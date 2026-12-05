import { useMutation } from 'convex/react';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, TextInput } from 'react-native';
import { api } from '@backend/_generated/api';
import { localDateContext } from '@/platform/local-date';
import { isLanguageCode, LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { proficiencyDefinition, type ProficiencyLevelId } from '@shared/learning-profile/proficiency';
import { isProfileEditSection, onboardingFlowFor, type OnboardingStep } from '@/domains/learning-profile/onboarding-flow';
import { desiredLanguageSelfStatement, isCompleteDesiredLanguageSelf, type DesiredLanguageSelf } from '@backend/domains/learning_profile/desired_language_self_catalog';
import { languageArchetypeFor, type LanguageArchetypeId } from '@backend/domains/learning_profile/language_archetypes';
import type { ExposureChannel, TrainingRhythm } from '@backend/domains/learning_profile/model';
import { DEFAULT_VOICE } from '@/platform/audio/tts-config';
import { useColors } from '@/components/ui';
import { MAX_READING_INTERESTS } from '@backend/domains/learning_profile/interest_catalog';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { SetupChrome, useSetupTransition } from './setup-chrome';
import { useL2 } from '@/shell/l2-provider';
import { setupDestination } from '@/shell/return-destination';
import { clearLanguageSetupReturn, languageSetupReturn } from './language-setup-return';
import {
  CoachStyleFields, InterestAreaFields, LanguageFields, LanguageLifeFields, LanguageSelfFields, ProficiencyFields,
  ReadingInterestFields, type CoachStyle, type SpeechSpeed,
} from './profile-fields';

const copy: Partial<Record<OnboardingStep, [string, string?]>> = {
  name: ['What should I call you?'],
  life: ['How does language fit your life?', 'L2 will shape Activities around your rhythm and the exposure you already get.'],
};

export function OnboardingScreen() {
  const { profile, profiles } = useL2();
  const { edit, returnTo, destination } = useLocalSearchParams<{ edit?: string; returnTo?: string; destination?: string }>();
  const [sealing, setSealing] = useState(false);
  const [storedReturn] = useState(languageSetupReturn);
  if (!sealing && isProfileEditSection(edit ?? null) && profile?.setupStatus === 'completed') {
    return <Redirect href={{ pathname: '/settings', params: { edit } }} />;
  }
  if (!sealing && profile?.setupStatus === 'completed') return <Redirect href={{ pathname: '/welcome', params: { destination: String(setupDestination(destination)) } }} />;
  const completed = profiles.filter(item => item.setupStatus === 'completed');
  const returnLanguage = [returnTo, storedReturn].find((candidate): candidate is LanguageCode =>
    typeof candidate === 'string' && isLanguageCode(candidate) &&
    completed.some(item => item.learningLanguage === candidate)) ?? completed[0]?.learningLanguage;
  return <LearningSetup returnLanguage={returnLanguage} setSealing={setSealing}
    onSealed={() => router.replace({ pathname: '/welcome', params: { destination: String(setupDestination(destination)) } })} />;
}

function LearningSetup({ returnLanguage, setSealing, onSealed }: {
  returnLanguage?: LanguageCode; setSealing: (sealing: boolean) => void; onSealed: () => void;
}) {
  const { profile, user, setLearningLanguage } = useL2();
  const play = useInteractionSound();
  const [flow] = useState(() => onboardingFlowFor({
    editingSection: null,
    hasCompletedProfile: !!returnLanguage,
    activeSetupStatus: profile?.setupStatus,
  }));
  const saveAccount = useMutation(api.domains.identity.interface.updateProfile);
  const complete = useMutation(api.domains.learning_profile.interface.completeSetup);
  const [stepIndex, setStep] = useState(0);
  const [name, setName] = useState(user?.displayName && !user.displayName.includes('@') ? user.displayName : '');
  const [language, setLanguage] = useState<LanguageCode | null>(profile?.learningLanguage ?? null);
  const [level, setLevel] = useState<ProficiencyLevelId | null>((proficiencyDefinition(profile?.proficiencyLevel ?? -1)?.id as ProficiencyLevelId | undefined) ?? null);
  const [identity, setIdentity] = useState<DesiredLanguageSelf>(profile?.desiredLanguageSelf ?? { contexts: [], qualities: [] });
  const [areas, setAreas] = useState<string[]>(profile?.interestAreas ?? []);
  const [topics, setTopics] = useState<string[]>(profile?.interests ?? []);
  const [style, setStyle] = useState<CoachStyle | null>(null);
  const [archetype, setArchetype] = useState<LanguageArchetypeId | null>(profile ? languageArchetypeFor(profile.learningLanguage, profile.languageArchetype)?.id ?? null : null);
  const [rhythm, setRhythm] = useState<TrainingRhythm>(profile?.trainingRhythm ?? 'flow');
  const [exposure, setExposure] = useState<ExposureChannel[]>(profile?.exposureChannels.length ? profile.exposureChannels : ['l2_only']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [selfPage, setSelfPage] = useState<'contexts' | 'qualities'>(isCompleteDesiredLanguageSelf(identity) ? 'qualities' : 'contexts');
  const step = flow?.steps[stepIndex];
  const page = step === 'desiredLanguageSelf' ? `${step}-${selfPage}` : (step ?? '');
  const { move, moving, style: transitionStyle } = useSetupTransition(page);
  const back = () => {
    setError('');
    move(-1, () => {
      if (step === 'desiredLanguageSelf' && selfPage === 'qualities') setSelfPage('contexts');
      else setStep(index => Math.max(0, index - 1));
    });
  };
  const handlesBack = stepIndex > 0;
  const backRef = useRef(back);
  const cancelRef = useRef(cancel);
  useLayoutEffect(() => {
    backRef.current = back;
    cancelRef.current = cancel;
  });
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !(handlesBack || returnLanguage)) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy && !moving) {
        if (handlesBack) backRef.current();
        else void cancelRef.current();
      }
      return true;
    });
    return () => listener.remove();
  }, [busy, handlesBack, moving, returnLanguage]));
  if (!flow || !step) return null;

  const first = flow.kind === 'first_language';
  const selectedLanguage = language ?? profile?.learningLanguage ?? null;
  const validIdentity = isCompleteDesiredLanguageSelf(identity);
  const valid = step === 'name' ? !!name.trim()
    : step === 'language' ? !!selectedLanguage : step === 'proficiencyLevel' ? level !== null
      : step === 'coachStyle' ? style !== null
        : step === 'desiredLanguageSelf' ? (selfPage === 'contexts' ? identity.contexts.length > 0 : validIdentity) : true;
  const lastStep = stepIndex === flow.steps.length - 1;
  const next = () => {
    if (lastStep) {
      void finish().then(saved => { if (saved) onSealed(); });
      return;
    }
    setError('');
    move(1, () => {
      if (step === 'desiredLanguageSelf' && selfPage === 'contexts') setSelfPage('qualities');
      else setStep(Math.min(stepIndex + 1, flow.steps.length - 1));
    });
  };

  async function finish() {
    if (lock.current) return false;
    if (level === null || style === null || !selectedLanguage || !validIdentity || (first && !name.trim())) {
      setError('Go back to review your choices before finishing setup.');
      return false;
    }
    lock.current = true; setBusy(true); setError(''); setSealing(true);
    try {
      if (first) await saveAccount({ displayName: name.trim() });
      const chosen = profile?.learningLanguage === selectedLanguage ? profile : await setLearningLanguage(selectedLanguage);
      if (!chosen) throw new Error('Learning Profile unavailable');
      await complete({
        learningProfileId: chosen.learningProfileId, proficiencyLevel: level, coachStyle: style,
        desiredLanguageSelf: identity, languageArchetype: archetype,
        trainingRhythm: rhythm, exposureChannels: exposure, interestAreas: areas, interests: topics,
        voice: profile?.voice ?? DEFAULT_VOICE, speed: speechSpeed(profile?.speed),
        budgetTimeZone: localDateContext().timeZone,
      });
      clearLanguageSetupReturn();
      return true;
    } catch {
      setSealing(false);
      play('notification.error');
      setError('Could not save your Learning Profile. Please try again.');
      return false;
    } finally { lock.current = false; setBusy(false); }
  }

  async function cancel() {
    if (lock.current || !returnLanguage) return;
    lock.current = true; setBusy(true); setError('');
    try {
      if (!await setLearningLanguage(returnLanguage)) throw new Error('Learning Profile unavailable');
      clearLanguageSetupReturn();
      router.replace('/home');
    }
    catch { setError('Could not switch back to your other Learning Profile.'); }
    finally { lock.current = false; setBusy(false); }
  }

  const languageLabel = selectedLanguage ? LANGUAGES[selectedLanguage].label : 'your new language';
  const firstName = name.trim().split(/\s+/)[0] || 'there';
  const [heading, description] = step === 'language' ? [name.trim() ? `What language do you want to learn, ${firstName}?` : 'What language do you want to learn?']
    : step === 'proficiencyLevel' ? [`What’s your current ${selectedLanguage ? `${languageLabel} ` : ''}level, ${firstName}?`, 'Choose what you can do today. This is a starting estimate.']
    : step === 'interestAreas' ? [`Let’s tailor this to you, ${firstName}`, 'Pick up to 5 situations you want the language to show up in.']
    : step === 'interests' ? [`What do you want to read about, ${firstName}?`, `Pick up to ${MAX_READING_INTERESTS}. L2 will use these to personalize what you read.`]
    : step === 'coachStyle' ? [`How should L2 talk with you, ${firstName}?`, 'Pick the voice for your readings and conversations. You can change it later.']
    : step === 'desiredLanguageSelf' ? [`${firstName}, who do you want to be in ${languageLabel}?`, desiredLanguageSelfStatement(languageLabel, identity)]
    : (copy[step] ?? []);

  return (
    <SetupChrome page={page} title={heading ?? 'Learning Profile'} subtitle={description}
      progress={{ step: stepIndex + 1, total: flow.steps.length }} animatedStyle={transitionStyle}
      primary={lastStep ? 'Start learning' : 'Continue'} onPrimary={next} busy={busy || moving} disabled={!valid} error={error}
      onBack={stepIndex > 0 ? back : undefined} onCancel={returnLanguage ? () => void cancel() : undefined}>
      {step === 'name' && <NameField value={name} onChange={setName} onNext={() => { if (valid && !moving) next(); }} />}
      {step === 'language' && <LanguageFields value={selectedLanguage} onChange={option => {
        setLanguage(option);
        if (option !== selectedLanguage) setArchetype(null);
      }} />}
      {step === 'proficiencyLevel' && <ProficiencyFields value={level} onChange={setLevel} />}
      {step === 'interestAreas' && <InterestAreaFields value={areas} onChange={setAreas} />}
      {step === 'interests' && <ReadingInterestFields value={topics} onChange={setTopics} />}
      {step === 'coachStyle' && <CoachStyleFields value={style} onChange={setStyle} />}
      {step === 'desiredLanguageSelf' && <LanguageSelfFields page={selfPage} value={identity} onChange={setIdentity} />}
      {step === 'life' && <LanguageLifeFields rhythm={rhythm} exposure={exposure} onExposure={setExposure} onRhythm={setRhythm} />}
    </SetupChrome>
  );
}

function speechSpeed(speed: string | undefined): SpeechSpeed {
  return speed === 'slow' || speed === 'fast' ? speed : 'normal';
}

function NameField({ value, onChange, onNext }: {
  value: string; onChange: (value: string) => void; onNext: () => void;
}) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return <TextInput accessibilityLabel="First name" placeholder="First name or nickname"
    placeholderTextColor={colors.muted + '80'} autoFocus={Platform.OS === 'web'}
    value={value} onChangeText={onChange} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    autoComplete="given-name" maxLength={60} returnKeyType="next" onSubmitEditing={onNext}
    style={[nameStyles.input, {
      borderBottomColor: focused || value ? colors.accent : colors.border,
      color: colors.text,
    }, Platform.OS === 'web' && nameStyles.webInput]} />;
}

const nameStyles = StyleSheet.create({
  input: {
    alignSelf: 'center', width: '100%', maxWidth: 448, minHeight: 74, paddingVertical: 14,
    borderBottomWidth: 2, fontFamily: 'Inter-Regular', fontSize: 34, textAlign: 'center',
  },
  webInput: { outlineWidth: 0 },
});
