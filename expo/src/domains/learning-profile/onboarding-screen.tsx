import { useMutation, useQuery } from 'convex/react';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, TextInput } from 'react-native';
import { useSystemColorScheme } from '@/theme/color-scheme';
import { api } from '@backend/_generated/api';
import { FEATURES } from '@backend/platform/features';
import { localDateContext } from '@/platform/local-date';
import { isLanguageCode, LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { proficiencyDefinition, type ProficiencyLevelId } from '@shared/learning-profile/proficiency';
import { isProfileEditSection, onboardingFlowFor, type OnboardingStep } from '@/domains/learning-profile/onboarding-flow';
import {
  DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID, DESIRED_LANGUAGE_SELF_QUALITY_BY_ID, desiredLanguageSelfStatement, isCompleteDesiredLanguageSelf,
  type DesiredLanguageSelf,
} from '@backend/domains/learning_profile/desired_language_self_catalog';
import { languageArchetypeFor, type LanguageArchetypeId } from '@backend/domains/learning_profile/language_archetypes';
import { coachScheduleDraftMatchesAllowance, defaultCoachScheduleForAllowance } from '@backend/domains/coach_access/coach_policy';
import type { CoachScheduleDraft } from '@backend/domains/coach_access/model';
import type { ExposureChannel, TrainingRhythm } from '@backend/domains/learning_profile/model';
import { DEFAULT_VOICE } from '@/platform/audio/tts-config';
import { DEFAULT_THEME_COLOR, isThemeColor } from '@/platform/browser/theme-colors';
import { AppearancePicker } from '@/components/appearance-picker';
import { Card, Label, ColorsContext, palette, useColors, type Appearance, type ThemeColor } from '@/components/ui';
import { COACH_STYLES, INTEREST_AREA_LABELS } from '@backend/domains/learning_profile/profile_options';
import { interestById, MAX_READING_INTERESTS } from '@backend/domains/learning_profile/interest_catalog';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { SetupChrome, SummaryRow, useSetupTransition } from './setup-chrome';
import { useL2 } from '@/shell/l2-provider';
import { isSupportedBirthYear } from '@/domains/learning-profile/birth-year';
import { setupDestination } from '@/shell/return-destination';
import { ScheduleSetupFields, schedulePageTitle, type SchedulePage } from './schedule-fields';
import { Commitment } from './commitment';
import { DeviceReminders } from './device-reminders';
import { clearLanguageSetupReturn, languageSetupReturn } from './language-setup-return';
import {
  ArchetypeFields, BirthYearField, CoachStyleFields, InterestAreaFields, LanguageFields, LanguageLifeFields, LanguageSelfFields, ProficiencyFields,
  ReadingInterestFields, VoiceFields, type CoachStyle, type SpeechSpeed,
} from './profile-fields';

const weekdayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SETUP_ORDER: OnboardingStep[] = ['language', 'name', 'proficiencyLevel', 'interestAreas', 'interests', 'coachStyle', 'desiredLanguageSelf', 'life'];

const copy: Partial<Record<OnboardingStep, [string, string?]>> = {
  name: ['What should I call you?'],
  birthYear: ['When were you born?', 'L2 uses this to pitch topics and examples to your stage of life.'],
  life: ['How does language fit your life?', 'L2 will shape Activities around your rhythm and the exposure you already get.'],
  coachSchedule: ['Make time for L2'],
  appearance: ['Make L2 yours', 'Choose how the app looks. You can change this anytime in settings.'],
  voice: ['Choose your audio', 'Pick a voice and default speed for pronunciation and story playback.'],
};

export function OnboardingScreen() {
  const { profile, profiles } = useL2();
  const { edit: requestedEdit, returnTo, destination } = useLocalSearchParams<{ edit?: string; returnTo?: string; destination?: string }>();
  const edit = /^coachHours[1-5]?$/.test(requestedEdit ?? '') ? 'coachSchedule' : requestedEdit;
  const [sealing, setSealing] = useState(false);
  const [storedReturn] = useState(languageSetupReturn);
  if (!sealing && isProfileEditSection(edit ?? null) && profile?.setupStatus === 'completed') {
    return <Redirect href={{ pathname: '/settings', params: {
      edit: edit === 'coachSchedule' && !FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? undefined : edit,
    } }} />;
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
  const { profile, user, setLearningLanguage, settings } = useL2();
  const p = useColors();
  const play = useInteractionSound();
  const systemAppearance = useSystemColorScheme();
  const [flow] = useState(() => {
    const setup = onboardingFlowFor({
      editingSection: null,
      hasCompletedProfile: !!returnLanguage,
      activeSetupStatus: profile?.setupStatus,
    });
    if (!setup || FEATURES.CALENDAR_GATED_ACCESS_ENABLED) return setup;
    // Setup asks only what L2 needs to plan the first day. Birth year, expression style,
    // appearance and voice keep their defaults and live in Settings; there is no summary
    // to confirm, and the last answer finishes setup.
    return { ...setup, steps: SETUP_ORDER.filter(step => setup.steps.includes(step)) };
  });
  const policy = useQuery(api.domains.coach_access.policies_interface.getCurrent,
    FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? {} : 'skip');
  const saveAccount = useMutation(api.domains.identity.interface.updateProfile);
  const saveSettings = useMutation(api.domains.identity.settings_interface.save);
  const complete = useMutation(api.domains.learning_profile.interface.completeSetup);
  const [stepIndex, setStep] = useState(0);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [name, setName] = useState(user?.displayName && !user.displayName.includes('@') ? user.displayName : '');
  const [year, setYear] = useState(user?.birthYear?.toString() ?? '2000');
  const [language, setLanguage] = useState<LanguageCode | null>(profile?.learningLanguage ?? null);
  const [level, setLevel] = useState<ProficiencyLevelId | null>((proficiencyDefinition(profile?.proficiencyLevel ?? -1)?.id as ProficiencyLevelId | undefined) ?? null);
  const [identity, setIdentity] = useState<DesiredLanguageSelf>(profile?.desiredLanguageSelf ?? { contexts: [], qualities: [] });
  const [areas, setAreas] = useState<string[]>(profile?.interestAreas ?? []);
  const [topics, setTopics] = useState<string[]>(profile?.interests ?? []);
  const [style, setStyle] = useState<CoachStyle | null>(null);
  const [archetype, setArchetype] = useState<LanguageArchetypeId | null>(profile ? languageArchetypeFor(profile.learningLanguage, profile.languageArchetype)?.id ?? null : null);
  const [rhythm, setRhythm] = useState<TrainingRhythm>(profile?.trainingRhythm ?? 'flow');
  const [exposure, setExposure] = useState<ExposureChannel[]>(profile?.exposureChannels.length ? profile.exposureChannels : ['l2_only']);
  const [schedulePage, setSchedulePage] = useState<SchedulePage>('commitment');
  const [scheduleDays, setScheduleDays] = useState<number>();
  const [scheduleDraft, setSchedule] = useState<CoachScheduleDraft | null>(null);
  const [appearance, setAppearance] = useState<Appearance>(() => settings?.theme === 'dark' || settings?.theme === 'light' ? settings.theme : 'system');
  const [accent, setAccent] = useState<ThemeColor>(() => isThemeColor(settings?.themeColor) ? settings.themeColor : DEFAULT_THEME_COLOR);
  const [voice, setVoice] = useState(profile?.voice ?? DEFAULT_VOICE);
  const [speed, setSpeed] = useState<SpeechSpeed>(profile?.speed === 'slow' || profile?.speed === 'fast' ? profile.speed : 'normal');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const [selfPage, setSelfPage] = useState<'contexts' | 'qualities'>(isCompleteDesiredLanguageSelf(identity) ? 'qualities' : 'contexts');
  const step = flow?.steps[stepIndex];
  const page = step === 'desiredLanguageSelf' ? `${step}-${selfPage}`
    : step === 'coachSchedule' ? `${step}-${schedulePage}` : (step ?? '');
  const { move, moving, style: transitionStyle } = useSetupTransition(page);
  const back = () => {
    setError('');
    move(-1, () => {
      if (step === 'desiredLanguageSelf' && selfPage === 'qualities') setSelfPage('contexts');
      else if (step === 'coachSchedule' && schedulePage !== 'commitment') setSchedulePage(schedulePage === 'reminders' ? 'times' : 'commitment');
      else if (reviewIndex !== null) { setStep(reviewIndex); setReviewIndex(null); }
      else setStep(index => Math.max(0, index - 1));
    });
  };
  const handlesBack = stepIndex > 0 && step !== 'commitment';
  const backRef = useRef(back);
  const cancelRef = useRef(cancel);
  useLayoutEffect(() => {
    backRef.current = back;
    cancelRef.current = cancel;
  });
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !(handlesBack || returnLanguage)) return;
    if (step === 'commitment') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy && !moving) {
        if (handlesBack) backRef.current();
        else void cancelRef.current();
      }
      return true;
    });
    return () => listener.remove();
  }, [busy, handlesBack, moving, returnLanguage, step]));
  if (!flow || !step) return null;

  const allowance = policy?.scheduleAllowance;
  const schedule = scheduleDraft ?? (policy && allowance
    ? defaultCoachScheduleForAllowance(rhythm, allowance, policy.effectivePolicy.notificationsEnabled) : null);
  const born = Number(year);
  const first = flow.kind === 'first_language';
  const selectedLanguage = language ?? profile?.learningLanguage ?? null;
  const validYear = isSupportedBirthYear(year);
  const selectedDays = new Set(schedule?.weeklySlots.map(slot => slot.weekday)).size;
  const dayCount = scheduleDays ?? (allowance ? Math.min(allowance.maxDays, Math.max(allowance.minDays, selectedDays)) : 0);
  const validSchedule = !!schedule && !!allowance && coachScheduleDraftMatchesAllowance(schedule, allowance) && selectedDays === dayCount;
  const validIdentity = isCompleteDesiredLanguageSelf(identity);
  const valid = step === 'name' ? !!name.trim() : step === 'birthYear' ? validYear
    : step === 'language' ? !!selectedLanguage : step === 'proficiencyLevel' ? level !== null
      : step === 'coachStyle' ? style !== null
        : step === 'desiredLanguageSelf' ? (selfPage === 'contexts' ? identity.contexts.length > 0 : validIdentity)
          : step === 'coachSchedule' ? !!schedule && !!allowance && (schedulePage === 'commitment' || validSchedule) : true;
  const streamlinedFinish = !FEATURES.CALENDAR_GATED_ACCESS_ENABLED && stepIndex === flow.steps.length - 1;
  const next = () => {
    if (streamlinedFinish) {
      void finish().then(saved => { if (saved) onSealed(); });
      return;
    }
    setError('');
    move(1, () => {
      if (step === 'desiredLanguageSelf' && selfPage === 'contexts') setSelfPage('qualities');
      else if (step === 'coachSchedule' && schedulePage !== 'reminders') setSchedulePage(schedulePage === 'commitment' ? 'times' : 'reminders');
      else {
        if (step === 'coachSchedule') setSchedule(schedule);
        if (step === 'life' || step === 'coachSchedule') setSchedulePage('commitment');
        setStep(Math.min(reviewIndex ?? stepIndex + 1, flow.steps.length - 1));
        setReviewIndex(null);
      }
    });
  };

  async function finish() {
    if (lock.current) return false;
    if (level === null || style === null || !selectedLanguage
      || (FEATURES.CALENDAR_GATED_ACCESS_ENABLED && !validSchedule) || !validIdentity || (first && !name.trim())
      || (first && flow?.steps.includes('birthYear') && !validYear)) {
      setError('Go back to review your choices before finishing setup.');
      return false;
    }
    lock.current = true; setBusy(true); setError(''); setSealing(true);
    try {
      // Only what the learner answered is saved; skipped questions keep their defaults.
      if (first) await saveAccount({ displayName: name.trim(), ...(flow?.steps.includes('birthYear') && { birthYear: born }) });
      if (first && flow?.steps.includes('appearance')) await saveSettings({ theme: appearance, themeColor: accent });
      const chosen = profile?.learningLanguage === selectedLanguage ? profile : await setLearningLanguage(selectedLanguage);
      if (!chosen) throw new Error('Learning Profile unavailable');
      await complete({
        learningProfileId: chosen.learningProfileId, proficiencyLevel: level, coachStyle: style,
        desiredLanguageSelf: identity, languageArchetype: archetype, trainingRhythm: rhythm, exposureChannels: exposure,
        interestAreas: areas, interests: topics, voice, speed,
        ...(FEATURES.CALENDAR_GATED_ACCESS_ENABLED
          ? { coachSchedule: schedule ?? undefined } : { budgetTimeZone: localDateContext().timeZone }),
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

  if (step === 'commitment') return <Commitment name={name} busy={busy} error={error} onBack={back} onSign={finish} onSealed={onSealed} />;

  const languageLabel = selectedLanguage ? LANGUAGES[selectedLanguage].label : 'your new language';
  const firstName = name.trim().split(/\s+/)[0] || 'there';
  const [heading, description] = step === 'language' ? [name.trim() ? `What language do you want to learn, ${firstName}?` : 'What language do you want to learn?']
    : step === 'proficiencyLevel' ? [`What’s your current ${selectedLanguage ? `${languageLabel} ` : ''}level, ${firstName}?`, 'Choose what you can do today. This is a starting estimate.']
    : step === 'interestAreas' ? [`Let’s tailor this to you, ${firstName}`, 'Pick up to 5 situations you want the language to show up in.']
    : step === 'interests' ? [`What do you want to read about, ${firstName}?`, FEATURES.DAILY_DELIVERY_ENABLED
      ? `Pick up to ${MAX_READING_INTERESTS}. L2 will use these to find your daily readings.`
      : `Pick up to ${MAX_READING_INTERESTS}. L2 will use these to personalize what you read.`]
    : step === 'languageArchetype' ? [`How would you love to express yourself in ${languageLabel}?`, 'Choose a voice to grow into. L2 will help you make it your own.']
    : step === 'coachStyle' ? [`How should L2 talk with you, ${firstName}?`, 'Pick the voice for your readings and conversations. You can change it later.']
    : step === 'desiredLanguageSelf' ? [`${firstName}, who do you want to be in ${languageLabel}?`, desiredLanguageSelfStatement(languageLabel, identity)]
    : step === 'coachSchedule' ? [schedulePageTitle[schedulePage]]
    : step === 'summary' ? [first ? 'Here’s your setup' : `Your ${languageLabel} setup`, FEATURES.CALENDAR_GATED_ACCESS_ENABLED
      ? 'Check your choices before L2 prepares your first week. You can change any of them later in Settings.'
      : 'You can change these choices anytime in Settings.']
    : (copy[step] ?? []);
  // Rows and wording match src/domains/learning-profile/ui/onboarding/summary-step.tsx.
  const listOrNone = (values: (string | undefined)[]) => values.filter(Boolean).join(', ') || 'None yet';
  const levelOption = proficiencyDefinition(level ?? -1);
  const scheduledWeekdays = weekdayNames.filter((_, index) => schedule?.weeklySlots.some(slot => slot.weekday === index + 1));
  const reviewRows: [OnboardingStep, string, string][] = [
    ['name', 'Name', name.trim() || '—'],
    ['birthYear', 'Born', year || '—'],
    ['language', 'Learning', selectedLanguage ? languageLabel : '—'],
    ['proficiencyLevel', 'Starting level', levelOption ? `${levelOption.band} · ${levelOption.title}` : '—'],
    ['interestAreas', 'Situations', listOrNone(areas.map(id => INTEREST_AREA_LABELS[id]?.label))],
    ['interests', 'Reading interests', listOrNone(topics.map(id => interestById(id)?.label))],
    ['coachStyle', 'L2’s voice', COACH_STYLES.find(item => item.id === style)?.title ?? '—'],
    ['desiredLanguageSelf', 'Who you want to be', [
      listOrNone(identity.contexts.map(id => DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id]?.label)),
      listOrNone(identity.qualities.map(id => DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id]?.label)),
    ].join(' · ')],
    ['languageArchetype', 'Expression', archetype && selectedLanguage ? languageArchetypeFor(selectedLanguage, archetype)?.name ?? '—' : 'Still discovering'],
    ['life', 'Rhythm', rhythm[0].toUpperCase() + rhythm.slice(1)],
    ['coachSchedule', 'Time with L2', schedule && scheduledWeekdays.length
      ? `${scheduledWeekdays.join(', ')} · ${schedule.weeklySlots.length} ${schedule.weeklySlots.length === 1 ? 'time' : 'times'} a week`
      : 'Not set'],
  ];
  const primary = streamlinedFinish ? 'Start learning' : (step === 'desiredLanguageSelf' && selfPage === 'contexts') || (step === 'coachSchedule' && schedulePage !== 'reminders') ? 'Continue'
    : reviewIndex !== null ? 'Back to review' : step === 'summary' ? 'Looks right'
      : step === 'languageArchetype' && !archetype ? 'Skip for now' : 'Continue';

  return (
    <ColorsContext.Provider value={step === 'appearance' ? palette(appearance === 'system' ? systemAppearance === 'dark' : appearance === 'dark', accent) : p}>
    <SetupChrome page={page} title={heading ?? 'Learning Profile'} subtitle={description}
      kicker={step === 'birthYear' ? `Hi ${name.trim()}, nice to meet you.` : undefined}
      progress={{ step: stepIndex + 1, total: flow.steps.length - (FEATURES.CALENDAR_GATED_ACCESS_ENABLED ? 1 : 0) }} animatedStyle={transitionStyle}
      primary={primary} onPrimary={next} busy={busy || moving} disabled={!valid} error={error}
      onBack={stepIndex > 0 ? back : undefined} onCancel={returnLanguage ? () => void cancel() : undefined}>
      {step === 'name' && <NameField value={name} onChange={setName} onNext={() => { if (valid && !moving) next(); }} />}
      {step === 'birthYear' && <BirthYearField value={year} onChange={setYear} disabled={busy} />}
      {step === 'language' && <LanguageFields value={selectedLanguage} onChange={option => {
        setLanguage(option);
        if (option !== selectedLanguage) setArchetype(null);
      }} />}
      {step === 'proficiencyLevel' && <ProficiencyFields value={level} onChange={setLevel} />}
      {step === 'interestAreas' && <InterestAreaFields value={areas} onChange={setAreas} />}
      {step === 'interests' && <ReadingInterestFields value={topics} onChange={setTopics} />}
      {step === 'coachStyle' && <CoachStyleFields value={style} onChange={setStyle} />}
      {step === 'desiredLanguageSelf' && <LanguageSelfFields page={selfPage} value={identity} onChange={setIdentity} />}
      {step === 'languageArchetype' && selectedLanguage && <ArchetypeFields language={selectedLanguage} value={archetype} onChange={setArchetype} />}
      {step === 'life' && <LanguageLifeFields rhythm={rhythm} exposure={exposure} onExposure={setExposure}
        onRhythm={value => { setRhythm(value); if (value !== rhythm) { setSchedule(null); setScheduleDays(undefined); } }} />}
      {step === 'coachSchedule' && (schedule && allowance ? <>
        <ScheduleSetupFields page={schedulePage} draft={schedule} dayCount={dayCount}
          allowance={allowance} onChange={setSchedule} onDayCount={setScheduleDays} />
        {schedulePage === 'reminders' && schedule.notificationsEnabled && <DeviceReminders />}
      </> : <Label variant="muted" accessibilityLiveRegion="polite">
        {policy === undefined ? 'Loading Coach Schedule options…' : 'Coach Schedule options are unavailable.'}
      </Label>)}
      {step === 'appearance' && <AppearancePicker mode={appearance} color={accent} onModeChange={setAppearance} onColorChange={setAccent} disabled={busy} />}
      {step === 'voice' && <VoiceFields voice={voice} speed={speed} onVoice={setVoice} onSpeed={setSpeed} language={selectedLanguage ?? undefined} />}
      {step === 'summary' && <Card style={{ gap: 0 }}>
        {reviewRows.filter(([key]) => flow.steps.includes(key)).map(([key, label, value]) => (
          <SummaryRow key={key} label={label} value={value} onEdit={() => move(-1, () => {
            setReviewIndex(stepIndex);
            setStep(flow.steps.indexOf(key));
            if (key === 'desiredLanguageSelf') setSelfPage('qualities');
            if (key === 'coachSchedule') setSchedulePage('commitment');
          })} />
        ))}
      </Card>}
    </SetupChrome>
    </ColorsContext.Provider>
  );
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
