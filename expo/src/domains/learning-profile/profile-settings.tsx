import { goToTab } from '@/shell/navigation';
import { Host, Picker, Switch } from '@expo/ui';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Id } from '@backend/_generated/dataModel';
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
import { localDateContext } from '@l2/platform/local-date';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { Button, Card, Field, Label, useColors } from '@/components/ui';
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
    {!FEATURES.CALENDAR_GATED_ACCESS_ENABLED && profile.setupStatus === 'completed' && <>
      <Label variant="caption" style={summaryStyles.heading}>TEACHER AGREEMENT</Label>
      <TeacherAgreementCard key={profile.learningProfileId} learningProfileId={profile.learningProfileId} />
    </>}
    <Card style={[summaryStyles.panel, panelTone]}>
      <SummaryRow label="Name" value={name} onEdit={() => onEdit('name')} />
      <SummaryRow label="Email" value={user?.email ?? 'Not available'} />
      <SummaryRow label="Born" value={user?.birthYear?.toString() ?? ''} onEdit={() => onEdit('birthYear')} />
      <SummaryRow label="Learning" value={`${language.flag} ${language.label}`} onEdit={() => onEdit('language')} />
      <SummaryRow label="Proficiency" value={proficiencyDefinition(profile.proficiencyLevel)?.title ?? 'Not selected'} onEdit={() => onEdit('proficiencyLevel')} />
      <SummaryRow label="Domains" onEdit={() => onEdit('interestAreas')}>
        <SummaryChips items={domains} />
      </SummaryRow>
      <SummaryRow label="Reading interests" editText onEdit={onReadingInterests}>
        {topics.length ? <SummaryChips items={topics} accented />
          : <Label variant="caption" style={summaryStyles.email}>Using your interest areas until you choose specific interests.</Label>}
      </SummaryRow>
      <SummaryRow label="Voice Persona" value={coach ? `${coach.icon} ${coach.title}` : 'Regular'} onEdit={() => onEdit('coachStyle')} />
      <SummaryRow label={`Your ${language.label} self`} onEdit={() => onEdit('desiredLanguageSelf')}>
        <Label style={summaryStyles.statement}>{desiredLanguageSelfStatement(language.label, profile.desiredLanguageSelf)}</Label>
        <View style={summaryStyles.chips}>
          <SummaryChips items={contexts} accented />
          <SummaryChips items={qualities} />
        </View>
      </SummaryRow>
      {FEATURES.LANGUAGE_ARCHETYPES_ENABLED && <SummaryRow label="Your expression style"
        value={languageArchetypeFor(profile.learningLanguage, profile.languageArchetype)?.name ?? 'Still discovering'}
        onEdit={() => onEdit('languageArchetype')} />}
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

type CheckInPreference = NonNullable<FunctionReturnType<typeof api.domains.coach_access.check_in_interface.getCheckInPreference>>;
type AgreementDraft = {
  enabled: boolean;
  weeklyDaysTarget: number;
  weekday: number;
  time: string;
  channel: CheckInPreference['channel'];
};

const checkInWeekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weeklyTargets = [2, 3, 4, 5];

export function TeacherAgreementCard({ learningProfileId }: { learningProfileId: Id<'learningProfiles'> }) {
  const stored = useQuery(api.domains.coach_access.check_in_interface.getCheckInPreference, { learningProfileId });
  const save = useMutation(api.domains.coach_access.check_in_interface.upsertCheckInPreference);
  const colors = useColors();
  const play = useInteractionSound();
  const [deviceZone] = useState(() => localDateContext().timeZone);
  const [draft, setDraft] = useState<Partial<AgreementDraft>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const saving = useRef(false);
  const minute = stored?.localMinute ?? 18 * 60;
  const storedTime = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const agreement: AgreementDraft = {
    enabled: stored?.enabled ?? false,
    weeklyDaysTarget: stored?.weeklyDaysTarget ?? 3,
    weekday: stored?.weekday ?? 1,
    time: storedTime,
    channel: stored?.channel ?? 'in_app',
    ...draft,
  };
  const timeZone = stored?.timeZone ?? deviceZone;
  const timeMatch = /^([01]?[0-9]|2[0-3]):([0-5][0-9])$/.exec(agreement.time.trim());
  const localMinute = timeMatch ? Number(timeMatch[1]) * 60 + Number(timeMatch[2]) : null;
  const canSave = stored === null || Object.keys(draft).length > 0;
  const options = weeklyTargets.includes(agreement.weeklyDaysTarget) ? weeklyTargets
    : [...weeklyTargets, agreement.weeklyDaysTarget].sort((a, b) => a - b);
  const host = { colorScheme: colors.dark ? 'dark' as const : 'light' as const, seedColor: colors.accent, matchContents: { vertical: true } };
  const rowBorder = { borderColor: colors.mutedSurface + '4d' };

  function edit(patch: Partial<AgreementDraft>) {
    setMessage(undefined);
    setDraft(value => ({ ...value, ...patch }));
  }

  async function saveAgreement() {
    if (saving.current || !canSave || (agreement.enabled && localMinute === null)) return;
    saving.current = true;
    setBusy(true);
    setMessage(undefined);
    const event = createWideEvent('learning_profile_updated').set('learning_profile.id', learningProfileId)
      .set('learning_profile.updated_fields', ['teacher_agreement']);
    try {
      await save({
        learningProfileId, enabled: agreement.enabled, weeklyDaysTarget: agreement.weeklyDaysTarget,
        weekday: agreement.weekday, localMinute: localMinute ?? minute, channel: agreement.channel, timeZone,
        pausedUntil: stored?.pausedUntil,
      });
      setDraft({});
      setMessage({ text: 'Agreement saved.' });
      play('notification.success');
      event.success().emit();
    } catch {
      setMessage({ text: 'Couldn’t save your agreement. Try again.', error: true });
      play('notification.error');
      event.failure('Teacher Agreement update failed').emit();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <Card style={[summaryStyles.panel, summaryPanelTone(colors)]}>
    {stored === undefined ? <Label variant="muted">Loading your agreement…</Label> : <>
      <View style={[summaryStyles.row, summaryStyles.rowLine, rowBorder]}>
        <Label variant="caption" style={[summaryStyles.rowLabel, agreementStyles.practiceLabel]}>Practice days per week</Label>
        <Host {...host} matchContents>
          <Picker selectedValue={agreement.weeklyDaysTarget} accessibilityLabel="Practice days per week"
            enabled={!busy} onValueChange={weeklyDaysTarget => edit({ weeklyDaysTarget })}>
            {options.map(days => <Picker.Item key={days} label={`${days} days`} value={days} />)}
          </Picker>
        </Host>
      </View>
      <View style={[summaryStyles.row, rowBorder]}>
        <Host {...host} style={agreementStyles.switchHost}>
          <Switch label="Enable weekly check-in" value={agreement.enabled} disabled={busy} onValueChange={enabled => edit({ enabled })} />
        </Host>
      </View>
      {agreement.enabled && <>
        <View style={agreementStyles.row}>
          <View style={agreementStyles.field}>
            <Label variant="caption">Preferred weekday</Label>
            <Host {...host}>
              <Picker selectedValue={agreement.weekday} accessibilityLabel="Preferred weekday"
                enabled={!busy} onValueChange={weekday => edit({ weekday })}>
                {checkInWeekdays.map((day, value) => <Picker.Item key={day} label={day} value={value} />)}
              </Picker>
            </Host>
          </View>
          <View style={agreementStyles.field}>
            <Field label="Time (24-hour)" value={agreement.time} placeholder="18:00"
              editable={!busy} maxLength={5} onChangeText={time => edit({ time })} />
          </View>
        </View>
        <Label variant="caption">{timeZone}</Label>
        {localMinute === null && <Label variant="caption" color={colors.danger}>Enter a time like 18:00.</Label>}
        <View style={agreementStyles.field}>
          <Label variant="caption">Delivery channel</Label>
          <Host {...host}>
            <Picker<CheckInPreference['channel']> selectedValue={agreement.channel} accessibilityLabel="Delivery channel"
              enabled={!busy} onValueChange={channel => edit({ channel })}>
              <Picker.Item label="In-app" value="in_app" />
              <Picker.Item label="Email" value="email" />
              {stored?.channel === 'push' && <Picker.Item label="Push (current)" value="push" />}
            </Picker>
          </Host>
        </View>
      </>}
      <Button label={busy ? 'Saving…' : 'Save check-in'} variant="secondary"
        disabled={busy || !canSave || (agreement.enabled && localMinute === null)}
        style={agreementStyles.save} onPress={() => { void saveAgreement(); }} />
      {message && <Label color={message.error ? colors.danger : colors.success} accessibilityLiveRegion="polite">{message.text}</Label>}
    </>}
  </Card>;
}

const agreementStyles = StyleSheet.create({
  practiceLabel: { flexShrink: 1 },
  switchHost: { alignSelf: 'stretch' },
  save: { alignSelf: 'flex-start', minHeight: 38, borderRadius: 12, paddingVertical: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' },
  field: { gap: 6, minWidth: 120 },
});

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
