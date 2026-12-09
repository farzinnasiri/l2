import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import { PROFILE_EDIT_LABELS, type ProfileEditSection } from '@/domains/learning-profile/onboarding-flow';
import { type ProficiencyLevelId } from '@shared/learning-profile/proficiency';
import { desiredLanguageSelfStatement, isCompleteDesiredLanguageSelf } from '@shared/learning-profile/desired_language_self_catalog';
import { languageArchetypeFor } from '@shared/learning-profile/language_archetypes';
import { Field } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { isSupportedBirthYear } from '@/domains/learning-profile/birth-year';
import { SetupChrome, useSetupTransition } from './setup-chrome';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from './language-setup-return';
import {
  ArchetypeFields, BirthYearField, CoachStyleFields, InterestAreaFields, LanguageFields, LanguageLifeFields, LanguageSelfFields,
  ProficiencyFields, type CoachStyle,
} from './profile-fields';

type Profile = NonNullable<ReturnType<typeof useL2>['profile']>;
/** Edits one part of the Learning Profile. `onCancel` also runs after a save, returning to where the edit started. */
export function EditProfileSection({ section, profile, onCancel }: { section: ProfileEditSection; profile: Profile; onCancel: () => void }) {
  const { user, profiles, setLearningLanguage } = useL2();
  const play = useInteractionSound();
  const saveProfile = useMutation(api.domains.learning_profile.interface.update);
  const saveAccount = useMutation(api.domains.identity.interface.updateProfile);
  const [name, setName] = useState(user?.displayName ?? '');
  const [year, setYear] = useState(user?.birthYear?.toString() ?? '');
  const [language, setLanguage] = useState<LanguageCode>(profile.learningLanguage);
  const [level, setLevel] = useState<ProficiencyLevelId | null>(profile.proficiencyLevel >= 0 ? profile.proficiencyLevel as ProficiencyLevelId : null);
  const [areas, setAreas] = useState(profile.interestAreas);
  const [style, setStyle] = useState<CoachStyle>((profile.coachStyle || 5) as CoachStyle);
  const [self, setSelf] = useState(profile.desiredLanguageSelf);
  const [selfPage, setSelfPage] = useState<'contexts' | 'qualities'>(isCompleteDesiredLanguageSelf(self) ? 'qualities' : 'contexts');
  const [archetype, setArchetype] = useState(languageArchetypeFor(profile.learningLanguage, profile.languageArchetype)?.id ?? null);
  const [rhythm, setRhythm] = useState(profile.trainingRhythm);
  const [exposure, setExposure] = useState(profile.exposureChannels);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const editingSelf = section === 'desiredLanguageSelf';
  const page = editingSelf ? selfPage : section;
  const transition = useSetupTransition(page);
  const valid = section === 'name' ? !!name.trim()
    : section === 'birthYear' ? isSupportedBirthYear(year)
      : section === 'proficiencyLevel' ? level !== null
        : !editingSelf || (selfPage === 'contexts' ? self.contexts.length > 0 : isCompleteDesiredLanguageSelf(self));

  async function save() {
    if (lock.current || !valid) return;
    if (editingSelf && selfPage === 'contexts') { transition.move(1, () => setSelfPage('qualities')); return; }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      switch (section) {
        case 'name':
          await saveAccount({ displayName: name.trim() });
          break;
        case 'birthYear':
          await saveAccount({ birthYear: Number(year) });
          break;
        case 'language': {
          const previous = profile.learningLanguage;
          if (language === previous) { onCancel(); return; }
          rememberLanguageSetupReturn(previous);
          try {
            const next = await setLearningLanguage(language);
            if (!next) throw new Error('Learning Profile unavailable');
            if (next.setupStatus !== 'completed') {
              router.replace({ pathname: '/onboarding', params: { returnTo: previous } });
              return;
            }
          } catch (cause) {
            clearLanguageSetupReturn();
            throw cause;
          }
          clearLanguageSetupReturn();
          play('notification.success');
          onCancel();
          return;
        }
        default: {
          const changes = {
            proficiencyLevel: { proficiencyLevel: level ?? undefined },
            interestAreas: { interestAreas: areas },
            coachStyle: { coachStyle: style },
            desiredLanguageSelf: { desiredLanguageSelf: self },
            languageArchetype: { languageArchetype: archetype },
            life: { trainingRhythm: rhythm, exposureChannels: exposure },
          };
          await saveProfile({ learningProfileId: profile.learningProfileId, ...changes[section] });
        }
      }
      play('notification.success');
      onCancel();
    } catch {
      play('notification.error');
      setError('Could not update your Learning Profile. Please try again.');
    } finally { lock.current = false; setBusy(false); }
  }

  const label = PROFILE_EDIT_LABELS[section];
  const languageLabel = LANGUAGES[profile.learningLanguage].label;
  return <SetupChrome page={page} editing={`Edit ${label}`}
    title={editingSelf ? `Who do you want to be in ${languageLabel}?` : label}
    subtitle={editingSelf ? desiredLanguageSelfStatement(languageLabel, self) : undefined}
    onCancel={onCancel} onBack={editingSelf && selfPage === 'qualities' ? () => transition.move(-1, () => setSelfPage('contexts')) : undefined}
    primary={busy ? 'Saving…' : editingSelf && selfPage === 'contexts' ? 'Continue' : 'Save'}
    onPrimary={() => void save()} disabled={!valid} busy={busy || transition.moving} error={error} animatedStyle={transition.style}>
    {section === 'name' && <Field label="First name" value={name} onChangeText={setName} autoComplete="given-name"
      maxLength={60} returnKeyType="done" onSubmitEditing={() => void save()} />}
    {section === 'birthYear' && <BirthYearField value={year} onChange={setYear} disabled={busy} />}
    {section === 'language' && <LanguageFields value={language} onChange={setLanguage} status={code =>
      profiles.some(item => item.learningLanguage === code && item.setupStatus === 'completed') ? undefined : 'Set up'} />}
    {section === 'proficiencyLevel' && <ProficiencyFields value={level} onChange={setLevel} />}
    {section === 'interestAreas' && <InterestAreaFields value={areas} onChange={setAreas} />}
    {section === 'coachStyle' && <CoachStyleFields value={style} onChange={setStyle} />}
    {editingSelf && <LanguageSelfFields page={selfPage} value={self} onChange={setSelf} />}
    {section === 'languageArchetype' && <ArchetypeFields language={profile.learningLanguage} value={archetype} onChange={setArchetype} />}
    {section === 'life' && <LanguageLifeFields rhythm={rhythm} onRhythm={setRhythm} exposure={exposure} onExposure={setExposure} />}
  </SetupChrome>;
}
