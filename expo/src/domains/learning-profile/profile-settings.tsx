import { goToTab } from '@/shell/navigation';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMutation } from 'convex/react';
import { useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarClock, ChevronRight, Pencil } from 'lucide-react-native';
import { api } from '@backend/_generated/api';
import { FEATURES } from '@l2/constants/features';
import { LANGUAGES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { PROFILE_EDIT_LABELS, type ProfileEditSection } from '@l2/domains/learning-profile/onboarding-flow';
import { proficiencyDefinition, type ProficiencyLevelId } from '@l2/domains/learning-profile/proficiency';
import { DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID, DESIRED_LANGUAGE_SELF_QUALITY_BY_ID, desiredLanguageSelfStatement, isCompleteDesiredLanguageSelf } from '@l2/domains/learning-profile/desired-language-self';
import { COACH_STYLES, INTEREST_AREA_LABELS } from '@l2/domains/learning-profile/profile-options';
import { languageArchetypeFor } from '@l2/domains/learning-profile/language-archetypes';
import { interestById } from '@l2/domains/learning-profile/interests';
import { Card, Field, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { isSupportedBirthYear } from '@l2/domains/learning-profile/birth-year';
import { SetupChrome, useSetupTransition } from './setup-chrome';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from './language-setup-return';
import {
  ArchetypeFields, BirthYearField, CoachStyleFields, InterestAreaFields, LanguageFields, LanguageLifeFields, LanguageSelfFields,
  ProficiencyFields, type CoachStyle,
} from './profile-fields';

type Profile = NonNullable<ReturnType<typeof useL2>['profile']>;
type Learner = ReturnType<typeof useL2>['user'];
type Editor = Exclude<ProfileEditSection, 'coachSchedule'>;

function summaryPanelTone(colors: ReturnType<typeof useColors>) {
  return { backgroundColor: colors.accent + '06', borderColor: colors.mutedSurface + '80' };
}

export function ProfileSummary({ profile, user, onEdit, onReadingInterests }: {
  profile: Profile; user: Learner; onEdit: (section: ProfileEditSection) => void; onReadingInterests: () => void;
}) {
  const p = useColors();
  const language = LANGUAGES[profile.learningLanguage];
  const name = user?.displayName || 'Learner';
  const initials = (user?.displayName || user?.email || 'L2').split(/[\s@._-]+/).filter(Boolean)
    .slice(0, 2).map(word => word[0].toUpperCase()).join('');
  const coach = COACH_STYLES.find(item => item.id === profile.coachStyle);
  const archetype = languageArchetypeFor(profile.learningLanguage, profile.languageArchetype);
  const topics = profile.interests.map(id => interestById(id)).flatMap(item => item ? [`${item.emoji} ${item.label}`] : []);
  const domains = profile.interestAreas.map(id => INTEREST_AREA_LABELS[id]).filter(Boolean)
    .map(area => `${area.icon} ${area.label}`);
  const contexts = profile.desiredLanguageSelf.contexts.map(id => DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id])
    .map(item => `${item.emoji} ${item.label}`);
  const qualities = profile.desiredLanguageSelf.qualities.map(id => DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id].label);
  const panelTone = summaryPanelTone(p);
  return <>
    <Label variant="caption" style={summaryStyles.heading}>YOUR SUMMARY</Label>
    <Card style={[summaryStyles.identity, panelTone]}>
      <View style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden', backgroundColor: p.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Label color={p.accent}>{initials}</Label>
        {!!user?.imageUrl && <Image source={user.imageUrl} alt="" accessible={false} style={{ position: 'absolute', width: 48, height: 48 }} />}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Label style={summaryStyles.value} numberOfLines={1}>{name}</Label>
        <Label variant="caption" style={summaryStyles.email} numberOfLines={1}>{user?.email ?? 'No email available'}</Label>
      </View>
    </Card>
    <Card style={[summaryStyles.panel, panelTone]}>
      <SummaryRow label="Name" value={name} onEdit={() => onEdit('name')} />
      <SummaryRow label="Email" value={user?.email ?? 'Not available'} />
      <SummaryRow label="Born" value={user?.birthYear?.toString() ?? ''} onEdit={() => onEdit('birthYear')} />
      <SummaryRow label="Learning" value={`${language.flag} ${language.label}`} onEdit={() => onEdit('language')} />
      <SummaryRow label="Proficiency" value={proficiencyDefinition(profile.proficiencyLevel)?.title ?? 'Not selected'} onEdit={() => onEdit('proficiencyLevel')} />
      <SummaryRow label={`Your ${language.label} self`} onEdit={() => onEdit('desiredLanguageSelf')}>
        <Label style={summaryStyles.statement}>{desiredLanguageSelfStatement(language.label, profile.desiredLanguageSelf)}</Label>
        <View style={summaryStyles.chips}>
          <SummaryChips items={contexts} accented />
          <SummaryChips items={qualities} />
        </View>
      </SummaryRow>
      <SummaryRow label="How L2 talks with you">
        <Label style={summaryStyles.statement}>
          {[coach ? `${coach.icon} ${coach.title}` : 'Regular',
            FEATURES.LANGUAGE_ARCHETYPES_ENABLED && (archetype ? `${archetype.name} style` : 'style still open')]
            .filter(Boolean).join(' · ')}
        </Label>
        <View style={summaryStyles.chips}>
          <EditChip label="Persona" onPress={() => onEdit('coachStyle')} />
          {FEATURES.LANGUAGE_ARCHETYPES_ENABLED && <EditChip label="Expression style" onPress={() => onEdit('languageArchetype')} />}
        </View>
      </SummaryRow>
      <SummaryRow label="What you care about">
        <Label variant="caption" style={summaryStyles.email}>Situations</Label>
        <SummaryChips items={domains} />
        <Label variant="caption" style={summaryStyles.email}>Topics to read about</Label>
        {topics.length ? <SummaryChips items={topics} accented />
          : <Label variant="caption" style={summaryStyles.email}>None picked yet. Reading Lab uses your situations.</Label>}
        <View style={summaryStyles.chips}>
          <EditChip label="Situations" onPress={() => onEdit('interestAreas')} />
          <EditChip label="Topics" onPress={onReadingInterests} />
        </View>
      </SummaryRow>
      <SummaryRow label="Language life"
        value={`${profile.trainingRhythm[0].toUpperCase() + profile.trainingRhythm.slice(1)} · ${profile.exposureChannels.length || 1} exposure ${profile.exposureChannels.length === 1 ? 'source' : 'sources'}`}
        onEdit={() => onEdit('life')} />
      {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <Pressable accessibilityRole="button" accessibilityLabel="Coach schedule, weekly times and email reminders"
        onPress={() => onEdit('coachSchedule')}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: p.accentSoft }}>
          <CalendarClock size={16} color={p.accent} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Label style={{ fontFamily: 'Inter-SemiBold', fontSize: 14 }}>Coach schedule</Label>
          <Label variant="caption">Weekly times and email reminders</Label>
        </View>
        <ChevronRight size={16} color={p.muted} />
      </Pressable>}
    </Card>
  </>;
}

function SummaryRow({ label, value, onEdit, editText, children }: {
  label: string; value?: string; onEdit?: () => void; editText?: boolean; children?: ReactNode;
}) {
  const colors = useColors();
  return <View style={[summaryStyles.row, { borderColor: colors.mutedSurface + '4d' }]}>
    <View style={summaryStyles.rowLine}>
      <Label variant="caption" style={summaryStyles.rowLabel}>{label}</Label>
      <View style={summaryStyles.rowValue}>
        {value !== undefined && <Label style={summaryStyles.value} numberOfLines={2}>{value}</Label>}
        {onEdit && <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${label.toLowerCase()}`} onPress={onEdit}
          style={({ pressed }) => [summaryStyles.edit, { opacity: pressed ? 0.7 : 1 }]}>
          <Pencil size={12} color={colors.muted} />
          {editText && <Label variant="caption" style={summaryStyles.rowLabel}>Edit</Label>}
        </Pressable>}
      </View>
    </View>
    {children}
  </View>;
}

function EditChip({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${label.toLowerCase()}`} onPress={onPress}
    style={({ pressed }) => [summaryStyles.editChip, { borderColor: colors.mutedSurface + '80', opacity: pressed ? 0.7 : 1 }]}>
    <Pencil size={11} color={colors.muted} />
    <Label variant="caption" style={summaryStyles.rowLabel}>{label}</Label>
  </Pressable>;
}

function SummaryChips({ items, accented }: { items: string[]; accented?: boolean }) {
  const colors = useColors();
  return <View style={summaryStyles.chips}>{items.map(item => <Label key={item}
    style={[summaryStyles.chip, { backgroundColor: accented ? colors.accent + '1a' : colors.background + '80',
      borderColor: accented ? colors.accent + '33' : colors.mutedSurface + '80' }]}>{item}</Label>)}</View>;
}

const summaryStyles = StyleSheet.create({
  heading: { fontFamily: 'Inter-Bold', fontSize: 11, lineHeight: 16, letterSpacing: 1.1 },
  identity: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, padding: 12, gap: 12 },
  panel: { gap: 12, borderRadius: 24, padding: 16 },
  row: { gap: 8, paddingVertical: 4, borderBottomWidth: 1 },
  rowLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  rowLabel: { fontFamily: 'Inter-SemiBold', fontSize: 11, lineHeight: 16, textTransform: 'uppercase' },
  rowValue: { flexShrink: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 4 },
  value: { flexShrink: 1, fontFamily: 'Inter-Bold', fontSize: 14, lineHeight: 20, letterSpacing: -.25 },
  email: { fontSize: 12, lineHeight: 16 },
  edit: { minHeight: 24, minWidth: 24, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  statement: { fontSize: 12, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  editChip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  chip: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 12, borderWidth: 1, fontSize: 11, lineHeight: 16 },
});

export function EditProfileSection({ section, profile, onCancel }: { section: Editor; profile: Profile; onCancel: () => void }) {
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
      goToTab('/home');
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
