import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { goalMonthRange, type DestinationId } from '@shared/learning-profile/goal';
import { movedToOverall } from '@shared/learning-profile/learner_level';
import { Field, Waiting } from '@/components/ui';
import { isSupportedBirthYear } from '@/domains/learning-profile/birth-year';
import { useLearningOverview } from '@/domains/learning-plan/learning-progress';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { EditorPage } from './editor-page';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from './language-setup-return';
import { BirthYearField, CoachStyleFields, LanguageFields, type CoachStyle } from './profile-fields';
import { PROFILE_EDIT_LABELS, isSetupSection, type ProfileEditSection, type SetupSection } from './profile-sections';
import { GoalStep } from './setup/goal-step';
import { InterestsStep } from './setup/interests-step';
import { LevelStep } from './setup/level-step';
import { SetupStage, useStage } from './setup/stage';
import { suggestedMonths, WhenStep } from './setup/when-step';

type Profile = NonNullable<ReturnType<typeof useL2>['profile']>;
const SETUP_FIELDS = { level: 'sky', interests: 'coral', goal: 'lilac' } as const;
type EditorProps = { profile: Profile; onCancel: () => void };

export function EditProfileSection({ section, ...props }: EditorProps & { section: ProfileEditSection }) {
  return isSetupSection(section)
    ? <SetupStage first={SETUP_FIELDS[section]}><SetupEditor section={section} {...props} /></SetupStage>
    : <FieldEditor section={section} {...props} />;
}

function useSaving(failure: string) {
  const play = useInteractionSound();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  async function save(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await work(); } catch {
      play('notification.error');
      setError(failure);
    } finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, save, play };
}

function SetupEditor({ section, profile, onCancel }: EditorProps & { section: SetupSection }) {
  const { busy, error, save, play } = useSaving('That didn’t save. Check your connection and try again.');
  const update = useMutation(api.domains.learning_profile.interface.update);
  const [interests, setInterests] = useState(profile.interests);
  const { learningProfileId } = profile;
  if (section === 'goal') return <GoalEditor profile={profile} onCancel={onCancel} />;
  if (section === 'level') return <LevelStep language={profile.learningLanguage} ensureProfile={() => Promise.resolve(learningProfileId)}
    onBack={onCancel} onDone={onCancel} doneLabel="Done" />;
  return <InterestsStep value={interests} onChange={setInterests} onBack={onCancel} doneLabel={busy ? 'Saving…' : 'Save'} busy={busy} error={error}
    onDone={() => void save(async () => {
      await update({ learningProfileId, interests });
      play('notification.success');
      onCancel();
    })} />;
}

function GoalEditor({ profile, onCancel }: EditorProps) {
  const { go } = useStage();
  const { busy, error, save, play } = useSaving('That didn’t save. Check your connection and try again.');
  const update = useMutation(api.domains.learning_profile.interface.update);
  const overview = useLearningOverview(profile.learningProfileId);
  const [choosingDate, setChoosingDate] = useState(false);
  const [destination, setDestination] = useState<DestinationId | null>(profile.goal?.destination ?? null);
  const [priorities, setPriorities] = useState(profile.goal?.priorities ?? []);
  const [passive, setPassive] = useState(profile.goal?.passive ?? []);
  const [months, setMonths] = useState(profile.goal?.months ?? null);
  if (!overview || !profile.level) return <Waiting label="Opening your goal…" />;
  const language = profile.learningLanguage;
  const startScore = overview.level.score;
  if (choosingDate && destination) {
    const input = { startScore, destination, language };
    const { soonest, latest } = goalMonthRange(input);
    const chosen = Math.min(latest, Math.max(soonest, months ?? suggestedMonths(input)));
    return <WhenStep language={language} startScore={startScore} destination={destination} months={chosen} passive={passive}
      onMonths={setMonths} onPassive={setPassive} onBack={() => go(() => setChoosingDate(false))}
      doneLabel={busy ? 'Saving…' : 'Save'} busy={busy} error={error}
      onDone={() => void save(async () => {
        await update({ learningProfileId: profile.learningProfileId, goal: { destination, priorities, passive, months: chosen } });
        play('notification.success');
        onCancel();
      })} />;
  }
  return <GoalStep language={language} level={movedToOverall(profile.level, startScore)} destination={destination} priorities={priorities}
    onDestination={next => {
      setDestination(next);
      setMonths(next === profile.goal?.destination ? profile.goal.months : suggestedMonths({ startScore, destination: next, language }));
    }}
    onPriorities={setPriorities} onBack={onCancel} onDone={() => go(() => setChoosingDate(true))} />;
}

function FieldEditor({ section, profile, onCancel }: EditorProps & { section: Exclude<ProfileEditSection, SetupSection> }) {
  const { user, profiles, setLearningLanguage } = useL2();
  const { busy, error, save, play } = useSaving('Could not save that. Please try again.');
  const saveProfile = useMutation(api.domains.learning_profile.interface.update);
  const saveAccount = useMutation(api.domains.identity.interface.updateProfile);
  const [name, setName] = useState(user?.displayName ?? '');
  const [year, setYear] = useState(user?.birthYear?.toString() ?? '');
  const [language, setLanguage] = useState<LanguageCode>(profile.learningLanguage);
  const [style, setStyle] = useState<CoachStyle>((profile.coachStyle || 5) as CoachStyle);
  const valid = section === 'name' ? !!name.trim() : section === 'birthYear' ? isSupportedBirthYear(year) : true;

  async function switchLanguage() {
    const previous = profile.learningLanguage;
    if (language === previous) return true;
    rememberLanguageSetupReturn(previous);
    try {
      const next = await setLearningLanguage(language);
      if (!next) throw new Error('Learning Profile unavailable');
      if (next.setupStatus !== 'completed') {
        router.replace({ pathname: '/onboarding', params: { returnTo: previous } });
        return false;
      }
    } catch (cause) {
      clearLanguageSetupReturn();
      throw cause;
    }
    clearLanguageSetupReturn();
    return true;
  }

  const submit = () => {
    if (!valid) return;
    void save(async () => {
      if (section === 'name') await saveAccount({ displayName: name.trim() });
      else if (section === 'birthYear') await saveAccount({ birthYear: Number(year) });
      else if (section === 'coachStyle') await saveProfile({ learningProfileId: profile.learningProfileId, coachStyle: style });
      else if (!await switchLanguage()) return;
      play('notification.success');
      onCancel();
    });
  };

  return <EditorPage title={PROFILE_EDIT_LABELS[section]} onCancel={onCancel} onSave={submit} saving={busy} disabled={!valid} error={error}>
    {section === 'name' && <Field label="First name" value={name} onChangeText={setName} autoComplete="given-name"
      maxLength={60} returnKeyType="done" onSubmitEditing={submit} />}
    {section === 'birthYear' && <BirthYearField value={year} onChange={setYear} disabled={busy} />}
    {section === 'language' && <LanguageFields value={language} onChange={setLanguage} status={code =>
      profiles.some(item => item.learningLanguage === code && item.setupStatus === 'completed') ? undefined : 'Set up'} />}
    {section === 'coachStyle' && <CoachStyleFields value={style} onChange={setStyle} />}
  </EditorPage>;
}
