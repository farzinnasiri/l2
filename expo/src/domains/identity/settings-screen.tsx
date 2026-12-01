import { DEFAULT_THEME_COLOR, isThemeColor, type ThemeColor } from '@l2/platform/browser/theme-colors';
import { useClerk } from '@clerk/expo';
import { Image } from 'expo-image';
import { useMutation, useQuery } from 'convex/react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import { Globe, LogOut, Palette, Save, User, Volume2, X } from 'lucide-react-native';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import { FEATURES } from '@l2/constants/features';
import { DEFAULT_VOICE } from '@l2/platform/audio/tts-config';
import type { LanguageCode } from '@l2/domains/learning-profile/languages';
import { isProfileEditSection, type ProfileEditSection } from '@l2/domains/learning-profile/onboarding-flow';
import { describeCoachScheduleSaveError } from '@l2/domains/coach-access/schedule-errors';
import { coachScheduleDraftMatchesAllowance, defaultCoachScheduleForAllowance } from '@l2/domains/coach-access/policy';
import type { CoachScheduleDraft } from '@l2/domains/coach-access/model';
import { AppearancePicker } from '@/components/appearance-picker';
import { type Appearance } from '@/theme/appearance';
import { Button, IconButton, Label, Waiting, useColors } from '@/components/ui';
import { ScheduleSetupFields, schedulePageTitle, type SchedulePage } from '@/domains/learning-profile/schedule-fields';
import { EditProfileSection, ProfileSummary } from '@/domains/learning-profile/profile-settings';
import { ReadingInterestFields, VoiceFields } from '@/domains/learning-profile/profile-fields';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { SetupChrome, useSetupTransition } from '@/domains/learning-profile/setup-chrome';
import { UpcomingAppointments } from '@/domains/learning-profile/upcoming-appointments';
import { DeviceReminders } from '@/domains/learning-profile/device-reminders';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from '@/domains/learning-profile/language-setup-return';
import { ttsCache } from '@/platform/audio/tts-cache';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import Animated, { FadeIn, SlideInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { motionTiming } from '@/theme/motion';

const tabs = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'theme', label: 'Theme', icon: Palette },
  { id: 'voice', label: 'Voice', icon: Volume2 },
  { id: 'language', label: 'Language', icon: Globe },
] as const;
type Tab = typeof tabs[number]['id'];
type TabKeyEvent = Parameters<NonNullable<ComponentProps<typeof Pressable>['onKeyDown']>>[0];

export function SettingsScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  return <SettingsContent requestedEdit={edit} />;
}

export function SettingsOverlay({ onClose }: { onClose: () => void }) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const [edit, setEdit] = useState<ProfileEditSection>();
  const locked = useRef(false);
  const setLocked = useCallback((value: boolean) => { locked.current = value; }, []);
  const reduced = useReducedMotion();
  const { bottom } = useSafeAreaInsets();
  const desktop = width >= 640;
  function dismiss() {
    if (locked.current) return;
    if (edit) setEdit(undefined);
    else onClose();
  }
  return <Modal transparent accessibilityLabel="Settings" onRequestClose={dismiss}>
    <View style={[styles.overlay, desktop && styles.centeredOverlay]}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={dismiss} />
      <Animated.View accessibilityViewIsModal accessibilityLabel="Settings"
        entering={reduced ? undefined : desktop ? FadeIn.duration(180) : SlideInDown.duration(280).easing(motionTiming('ui', 'drawer').easing)}
        style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: desktop ? 0 : bottom },
          desktop ? [styles.dialog, { borderColor: colors.border }] : { borderTopWidth: 1, borderColor: colors.border }]}>
        <SettingsContent requestedEdit={edit} overlay={{ onClose, setEdit, setLocked }} />
        {!desktop && <View pointerEvents="none" style={[styles.handle, { backgroundColor: colors.muted }]} />}
      </Animated.View>
    </View>
  </Modal>;
}

function SettingsContent({ requestedEdit, overlay }: {
  requestedEdit?: string;
  overlay?: {
    onClose: () => void;
    setEdit: (section?: ProfileEditSection) => void;
    setLocked: (locked: boolean) => void;
  };
}) {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const edit = /^coachHours[1-5]?$/.test(requestedEdit ?? '') ? 'coachSchedule' : requestedEdit;
  const { settings, user, profile, setLearningLanguage, setSettingsPreview } = useL2();
  const { signOut } = useClerk();
  const play = useInteractionSound();
  const save = useMutation(api.domains.identity.settings_interface.save);
  const saveProfile = useMutation(api.domains.learning_profile.interface.update);
  const [tab, setTab] = useState<Tab>('profile');
  const tabButtons = useRef<Partial<Record<Tab, ComponentRef<typeof Pressable> | null>>>({});
  const [interestDraft, setInterestDraft] = useState<string[] | null>(() => edit === 'interests' ? profile?.interests ?? null : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [draftMode, setDraftMode] = useState<Appearance>();
  const [draftColor, setDraftColor] = useState<ThemeColor>();
  const [draftSound, setDraftSound] = useState<boolean>();
  const [draftVoice, setDraftVoice] = useState<ComponentProps<typeof VoiceFields>['voice']>();
  const [draftSpeed, setDraftSpeed] = useState<ComponentProps<typeof VoiceFields>['speed']>();
  const storedMode: Appearance = settings?.theme === 'light' || settings?.theme === 'dark' ? settings.theme : 'system';
  const storedColor = isThemeColor(settings?.themeColor) ? settings.themeColor : DEFAULT_THEME_COLOR;
  const mode = draftMode ?? storedMode;
  const accent = draftColor ?? storedColor;
  useFocusEffect(useCallback(() => {
    setSettingsPreview({ mode: draftMode, color: draftColor, sound: draftSound });
    return () => setSettingsPreview(null);
  }, [draftColor, draftMode, draftSound, setSettingsPreview]));
  const lock = useRef(false);

  async function run(action: () => Promise<unknown>, failure = 'Could not save this change. Please try again.') {
    if (lock.current) return;
    lock.current = true;
    overlay?.setLocked(true);
    setBusy(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch { play('notification.error'); setError(failure); }
    finally { lock.current = false; overlay?.setLocked(false); setBusy(false); }
  }

  function changeLanguage(language: LanguageCode) {
    void run(async () => {
      const previous = profile?.learningLanguage;
      if (previous) rememberLanguageSetupReturn(previous);
      try {
        const next = await setLearningLanguage(language);
        if (!next) throw new Error('Learning Profile unavailable');
        overlay?.onClose();
        if (next.setupStatus === 'completed') clearLanguageSetupReturn();
        else router.replace({ pathname: '/onboarding', params: { returnTo: previous } });
      } catch (cause) {
        clearLanguageSetupReturn();
        throw cause;
      }
    }, 'Could not switch language. Please try again.');
  }

  function leaveSettings() {
    if (overlay) overlay.onClose();
    else if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  function close() {
    if (!lock.current) leaveSettings();
  }

  function cancelEdit() {
    if (overlay) overlay.setEdit();
    else router.replace('/settings');
  }

  function openEditor(section: ProfileEditSection) {
    if (overlay) overlay.setEdit(section);
    else router.push({ pathname: '/settings', params: { edit: section } });
  }

  if (edit === 'coachSchedule' && FEATURES.CALENDAR_GATED_ACCESS_ENABLED) {
    return <CoachSchedule key={profile?.learningProfileId} onCancel={cancelEdit} />;
  }
  if (profile && edit && isProfileEditSection(edit) && edit !== 'coachSchedule') {
    return <EditProfileSection key={`${profile.learningProfileId}:${edit}`} section={edit} profile={profile} onCancel={cancelEdit} />;
  }

  const editingInterests = interestDraft !== null && !!profile;
  const storedSound = settings?.soundEffectsEnabled !== false;
  const storedVoice = profile?.voice ?? DEFAULT_VOICE;
  const storedSpeed = profile?.speed === 'slow' || profile?.speed === 'fast' ? profile.speed : 'normal';
  const sound = draftSound ?? storedSound;
  const toggleSound = () => { play('interaction.toggle'); setDraftSound(!sound); };
  const voice = draftVoice ?? storedVoice;
  const speed = draftSpeed ?? storedSpeed;
  const accountChanged = mode !== storedMode || accent !== storedColor || sound !== storedSound;
  const profileChanged = !!profile && (voice !== storedVoice || speed !== storedSpeed);
  const activePalette = colors;

  return <View style={[styles.frame, { backgroundColor: activePalette.background }]}>
      <View style={[styles.panel, !overlay && width >= 640 && { borderWidth: 1, borderRadius: 20, backgroundColor: activePalette.background },
        { borderColor: activePalette.border }]}>
        <View style={[styles.header, width < 640 && overlay && styles.headerCompact]}>
          <Label variant="heading" style={width < 640 && overlay ? styles.headingCompact : undefined}>{editingInterests ? 'Reading interests' : 'Settings'}</Label>
          <View style={styles.close}><IconButton icon={X} label="Close Settings" size={16} disabled={busy} onPress={close} /></View>
        </View>
        {!editingInterests && <View accessibilityRole="tablist" accessibilityLabel="Settings panels"
          style={[styles.tabs, { backgroundColor: activePalette.mutedSurface }]}>
          {tabs.map(({ id, label, icon: Icon }, index) => (
            <Pressable key={id} ref={node => { tabButtons.current[id] = node; }}
              accessibilityRole="tab" accessibilityState={{ selected: tab === id, disabled: busy }}
              tabIndex={tab === id ? 0 : -1} disabled={busy} onPress={() => { setTab(id); setError(''); }}
              {...Platform.OS === 'web' && { onKeyDown: (event: TabKeyEvent) => {
                const target = { ArrowLeft: (index + 3) % 4, ArrowRight: (index + 1) % 4, Home: 0, End: 3 }[event.nativeEvent.key];
                if (target === undefined) return;
                event.preventDefault();
                const next = tabs[target].id;
                setError('');
                setTab(next);
                tabButtons.current[next]?.focus();
              } }}
              style={({ pressed }) => [styles.tab, width >= 640 && styles.tabWide, tab === id && styles.tabSelected, { backgroundColor: tab === id ? activePalette.background : 'transparent',
                opacity: pressed ? 0.7 : 1 }]}>
              <Icon size={width >= 640 ? 14 : 16} color={tab === id ? activePalette.text : activePalette.muted} />
              <Label style={[styles.tabLabel, width >= 640 && styles.tabLabelWide]} color={tab === id ? activePalette.text : activePalette.muted}>{label}</Label>
            </Pressable>
          ))}
        </View>}
        <ScrollView key={editingInterests ? 'interests' : tab} style={styles.scroll}
          contentContainerStyle={[styles.content, tab === 'profile' && !editingInterests && styles.profileContent]}
          keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {editingInterests && <>
            <Label variant="muted">
              {FEATURES.DAILY_DELIVERY_ENABLED
                ? 'New choices shape future daily readings. Existing readings stay unchanged.'
                : 'Your interests guide Reading Lab topics and suggested readings.'}
            </Label>
            <ReadingInterestFields value={interestDraft} onChange={setInterestDraft} />
          </>}
          {!editingInterests && tab === 'profile' && <>
            {profile ? <ProfileSummary profile={profile} user={user} onEdit={openEditor}
              onReadingInterests={() => { setError(''); setNotice(''); setInterestDraft(profile.interests); }} /> :
              <View style={{ alignItems: 'center', gap: 16, paddingVertical: 32 }}>
                <Label variant="muted" style={{ textAlign: 'center' }}>Complete your profile to see your summary!</Label>
                <Button label="Get Started" onPress={() => router.replace('/onboarding')} />
              </View>}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
              onPress={() => { void run(async () => { await signOut(); overlay?.onClose(); router.replace('/'); }, 'Could not log out. Please try again.'); }}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1, minHeight: 44 }]}>
              <LogOut size={18} color={colors.danger} /><Label color={colors.danger}>Log out</Label>
            </Pressable>
            <View style={[styles.row, { justifyContent: 'center' }]}>
              <Label variant="caption">Made by</Label>
              <Image alt="ooof labs" style={{ width: 112, height: 34 }}
                source={colors.dark ? require('../../../../public/brand/ooof-labs/ooof-labs-white.svg')
                  : require('../../../../public/brand/ooof-labs/ooof-labs-petrol.svg')} />
            </View>
          </>}
          {!editingInterests && tab === 'theme' && <AppearancePicker mode={mode} color={accent}
            onModeChange={setDraftMode} onColorChange={setDraftColor} disabled={busy} />}
          {!editingInterests && tab === 'voice' && <>
            <View style={styles.settingsGroup}>
              <Label style={styles.settingHeading}>Sound</Label>
              <View style={[styles.settingCard, styles.soundCard, { backgroundColor: colors.accent + '06' }]}>
                <View style={styles.settingCopy}>
                  <Label style={styles.settingHeading}>Sensory feedback</Label>
                  <Label variant="caption" style={styles.settingHint}>L2 semantic palette · precise controls, airy surfaces, warm progress, and restrained warnings.</Label>
                </View>
                <View style={styles.soundActions}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Preview sound effects" disabled={!sound || busy}
                    style={({ pressed }) => [styles.previewSound, { opacity: !sound || busy ? .45 : pressed ? .78 : 1 }]}
                    onPress={() => play('notification.success')}>
                    <Volume2 size={14} color={colors.text} />
                    <Label style={styles.settingHint}>Preview</Label>
                  </Pressable>
                  <Pressable accessibilityRole="switch" accessibilityLabel="Toggle sound effects"
                    aria-checked={sound} accessibilityState={{ checked: sound, disabled: busy }} disabled={busy}
                    onPress={toggleSound}
                    {...Platform.OS === 'web' && { onKeyDown: (event: TabKeyEvent) => {
                      if (event.nativeEvent.key !== ' ' || busy) return;
                      event.preventDefault();
                      if (!event.nativeEvent.repeat) toggleSound();
                    } }}
                    style={({ pressed }) => [styles.soundSwitch, { opacity: busy ? .5 : pressed ? .8 : 1 }]}>
                    <View style={[styles.switchTrack, { backgroundColor: sound ? colors.accent : colors.border,
                      alignItems: sound ? 'flex-end' : 'flex-start' }]}>
                      <View style={[styles.switchThumb, { backgroundColor: colors.dark ? sound ? colors.onAccent : colors.text : colors.background }]} />
                    </View>
                  </Pressable>
                </View>
              </View>
            </View>
            {profile && <VoiceFields voice={voice} speed={speed}
              language={profile.learningLanguage} setup={false} disabled={busy}
              onVoice={setDraftVoice} onSpeed={setDraftSpeed} />}
            <AudioCache />
          </>}
          {!editingInterests && tab === 'language' && <View style={styles.settingsGroup}>
            <Label style={styles.settingHeading}>Language Workspace</Label>
            <View style={[styles.settingCard, styles.languageCard, { backgroundColor: colors.accent + '06' }]}>
              <LanguageProfileSwitcher appearance="field" align="start" onSelect={changeLanguage} disabled={busy} />
              <Label variant="caption" style={styles.settingHint}>Each language has its own learning profile, history, and settings.</Label>
            </View>
          </View>}
        </ScrollView>

        {error ? <Label color={activePalette.danger} accessibilityLiveRegion="assertive" style={styles.error}>{error}</Label> : null}
        {notice ? <Label color={activePalette.success} accessibilityLiveRegion="polite" style={styles.error}>{notice}</Label> : null}
        {editingInterests && <View style={[styles.footer, { borderColor: colors.border }]}>
          <Button label="Back" variant="ghost" disabled={busy} onPress={() => { setError(''); setInterestDraft(null); }} />
          <Button label={busy ? 'Saving…' : 'Save interests'} disabled={busy} onPress={() => void run(async () => {
            await saveProfile({ learningProfileId: profile.learningProfileId, interests: interestDraft });
            play('notification.success');
            setInterestDraft(null);
            setNotice('Reading interests saved');
          }, 'Could not save reading interests. Please try again.')} />
        </View>}
        {!editingInterests && <View style={[styles.footer, styles.saveFooter, width < 640 && overlay && styles.footerCompact, { borderColor: activePalette.border }]}>
          <Button label={notice === 'Settings saved' && !accountChanged && !profileChanged ? 'Done' : 'Cancel'}
            variant="secondary" style={[styles.footerButton, width < 640 && styles.footerButtonCompact]} disabled={busy} onPress={close} />
          <Button label={busy ? 'Saving…' : 'Save'} icon={Save} style={[styles.footerButton, width < 640 && styles.footerButtonCompact]} disabled={busy}
            onPress={() => void run(async () => {
              if (accountChanged) await save({ theme: mode, themeColor: accent, soundEffectsEnabled: sound });
              if (profileChanged && profile) await saveProfile({ learningProfileId: profile.learningProfileId, voice, speed });
              setDraftMode(undefined);
              setDraftColor(undefined);
              setDraftSound(undefined);
              setDraftVoice(undefined);
              setDraftSpeed(undefined);
              play('notification.success');
              setNotice('Settings saved');
            }, 'Could not save settings. Please try again.')} />
        </View>}
      </View>
    </View>;
}

function AudioCache() {
  const colors = useColors();
  const [stats, setStats] = useState<Awaited<ReturnType<typeof ttsCache.getStats>>>();
  const [clearing, setClearing] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let active = true;
    void ttsCache.getStats().then(value => { if (active) setStats(value); })
      .catch(() => { if (active) setMessage('Could not read the audio cache.'); });
    return () => { active = false; };
  }, []);

  async function clear() {
    setClearing(true);
    setMessage('');
    try {
      await ttsCache.clear();
      const next = await ttsCache.getStats();
      setStats(next);
      setMessage(next.count ? 'Some pronunciations are still cached.' : 'Audio cache cleared.');
    } catch {
      setMessage('Could not clear the audio cache. Please try again.');
    } finally {
      setClearing(false);
    }
  }

  return <View style={[styles.settingsGroup, styles.cache, { borderTopColor: colors.border }]}>
    <Label style={styles.settingHeading}>Audio Cache</Label>
    <View style={[styles.settingCard, styles.cacheCard, { backgroundColor: colors.accent + '06' }]}>
      <View style={styles.cacheRow}>
        <Label variant="caption" style={styles.settingHint}>Cached Pronunciations:</Label>
        <Label style={styles.settingHint}>{stats?.count ?? '—'}</Label>
      </View>
      <View style={styles.cacheRow}>
        <Label variant="caption" style={styles.settingHint}>Storage Used:</Label>
        <Label style={styles.settingHint}>{stats ? `${(stats.estimatedSize / 1024 / 1024).toFixed(2)} MB` : '—'}</Label>
      </View>
      <Button label={clearing ? 'Clearing…' : 'Clear Cache'} variant="secondary"
        style={styles.cacheButton} disabled={clearing || !stats?.count} onPress={() => void clear()} />
      {message ? <Label variant="caption" accessibilityLiveRegion="polite">{message}</Label> : null}
    </View>
  </View>;
}

function CoachSchedule({ onCancel }: { onCancel: () => void }) {
  const { learningProfileId, profile } = useL2();
  const play = useInteractionSound();
  const [now] = useState(() => Date.now());
  const savingRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const data = useQuery(api.domains.coach_access.availability_interface.getSchedule,
    learningProfileId ? { learningProfileId, presentationNow: now } : 'skip');
  const update = useMutation(api.domains.coach_access.availability_interface.saveRecurringSchedule);
  const schedule = data?.schedule;
  if (!learningProfileId || data === undefined) return <Waiting label="Opening your Coach Schedule…" />;
  const initial = schedule ? {
    revision: schedule.revision, weeklySlots: schedule.weeklySlots, timeZone: schedule.timeZone,
    notificationsEnabled: schedule.notificationsEnabled, reminderOffsetMinutes: schedule.reminderOffsetMinutes,
  } : defaultCoachScheduleForAllowance(profile?.trainingRhythm ?? 'flow', data.allowance, data.policy.notificationsEnabled);

  return <ScheduleEditor initial={initial} allowance={data.allowance} saving={saving} error={error}
    onSave={draft => void save(learningProfileId, draft)} onCancel={onCancel}>
    {schedule && <UpcomingAppointments schedule={data} profileId={learningProfileId} />}
  </ScheduleEditor>;

  async function save(id: NonNullable<typeof learningProfileId>, current: CoachScheduleDraft & { revision?: number }) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true); setError('');
    try {
      const { revision, ...values } = current;
      await update({ learningProfileId: id, expectedRevision: revision, draft: values });
      play('notification.success');
      onCancel();
    } catch (cause) {
      play('notification.error');
      setError(describeCoachScheduleSaveError(cause).message);
    } finally { savingRef.current = false; setSaving(false); }
  }
}

function ScheduleEditor({ initial, allowance, saving, error, onSave, onCancel, children }: {
  initial: CoachScheduleDraft & { revision?: number };
  allowance: Parameters<typeof coachScheduleDraftMatchesAllowance>[1];
  saving: boolean; error: string; children: ReactNode;
  onSave: (draft: CoachScheduleDraft & { revision?: number }) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState<CoachScheduleDraft>(initial);
  const [revision] = useState(initial.revision);
  const [page, setPage] = useState<SchedulePage>('commitment');
  const [dayCount, setDayCount] = useState(() => Math.min(allowance.maxDays, Math.max(allowance.minDays,
    new Set(initial.weeklySlots.map(slot => slot.weekday)).size)));
  const transition = useSetupTransition(page);
  const selectedDays = new Set(draft.weeklySlots.map(slot => slot.weekday)).size;
  const valid = coachScheduleDraftMatchesAllowance(draft, allowance) && selectedDays === dayCount;

  return <SetupChrome page={page} title={schedulePageTitle[page]} editing="Edit Coach schedule"
    subtitle={draft.timeZone} animatedStyle={transition.style}
    onCancel={onCancel} onBack={page === 'commitment' ? undefined : () => transition.move(-1, () => setPage(page === 'times' ? 'commitment' : 'times'))}
    primary={saving ? 'Saving…' : page === 'reminders' ? 'Save these times' : 'Continue'} busy={saving || transition.moving} error={error}
    disabled={page !== 'commitment' && !valid} onPrimary={() => {
      if (page === 'reminders') onSave({ ...draft, revision });
      else transition.move(1, () => setPage(page === 'commitment' ? 'times' : 'reminders'));
    }}>
    <ScheduleSetupFields page={page} draft={draft} dayCount={dayCount} allowance={allowance} onChange={setDraft} onDayCount={setDayCount} />
    {page === 'reminders' && <>
      {draft.notificationsEnabled && <DeviceReminders />}
      {children}
    </>}
  </SetupChrome>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  centeredOverlay: { justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', height: '92%', maxHeight: 680, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  dialog: { maxWidth: 448, height: '100%', borderWidth: 1, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 10, borderBottomRightRadius: 10,
    boxShadow: '0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a' },
  frame: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  panel: { width: '100%', maxWidth: 448, flex: 1, maxHeight: 680, minHeight: 0, paddingHorizontal: 24 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center' },
  headerCompact: { justifyContent: 'center' },
  headingCompact: { marginTop: 10 },
  handle: { position: 'absolute', top: 8, alignSelf: 'center', width: 40, height: 6, borderRadius: 3, opacity: .25 },
  close: { position: 'absolute', top: 10, right: -14 },
  tabs: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderRadius: 12, padding: 4, gap: 2 },
  tab: { flex: 1, paddingVertical: 6, gap: 2, minHeight: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  tabWide: { flexDirection: 'row', gap: 6 },
  tabSelected: { boxShadow: '0 1px 2px #0d10131a' },
  tabLabel: { fontSize: 11, lineHeight: 16, fontFamily: 'Inter-SemiBold', textAlign: 'center' },
  tabLabelWide: { fontSize: 12 },
  scroll: { flex: 1, minHeight: 0 },
  content: { gap: 16, paddingTop: 24, paddingBottom: 16 },
  profileContent: { paddingHorizontal: 4 },
  settingsGroup: { gap: 12 },
  settingHeading: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  settingHint: { fontSize: 12, lineHeight: 16 },
  settingCard: { borderRadius: 10, padding: 12 },
  settingCopy: { flex: 1, minWidth: 0 },
  soundCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  soundActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previewSound: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, minHeight: 32 },
  soundSwitch: { minHeight: 44, justifyContent: 'center', borderRadius: 16 },
  switchTrack: { width: 32, height: 18, borderRadius: 9, paddingHorizontal: 1, justifyContent: 'center' },
  switchThumb: { width: 16, height: 16, borderRadius: 8 },
  languageCard: { gap: 8, padding: 16 },
  cache: { borderTopWidth: 1, paddingTop: 8 },
  cacheCard: { gap: 8 },
  cacheRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cacheButton: { marginTop: 4, minHeight: 32, borderRadius: 8, paddingVertical: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  saveFooter: { justifyContent: 'flex-end', paddingTop: 16, paddingBottom: 24, marginTop: 16 },
  footerCompact: { paddingTop: 12, paddingBottom: 0 },
  footerButton: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  footerButtonCompact: { flex: 1, minHeight: 40 },
  error: { paddingBottom: 10, fontSize: 14 },
});
