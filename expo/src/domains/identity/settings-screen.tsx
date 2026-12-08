import { DEFAULT_THEME_COLOR, isThemeColor, type ThemeColor } from '@/platform/browser/theme-colors';
import { useClerk } from '@clerk/expo';
import { Image } from 'expo-image';
import { useMutation } from 'convex/react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { Brain, ChevronRight, Globe, LogOut, Palette, Save, User, Volume2, X } from 'lucide-react-native';
import { Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { DEFAULT_VOICE } from '@/platform/audio/tts-config';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { isProfileEditSection, type ProfileEditSection } from '@/domains/learning-profile/onboarding-flow';
import { AppearancePicker } from '@/components/appearance-picker';
import { type Appearance } from '@/theme/appearance';
import { Button, IconButton, Label, useColors } from '@/components/ui';
import { CollectionPaper } from '@/components/collection-header';
import { uiLayout } from '@/theme/layout';
import { radius, space, type } from '@/theme/tokens';
import { EditProfileSection, ProfileSummary } from '@/domains/learning-profile/profile-settings';
import { ReadingInterestFields, VoiceFields } from '@/domains/learning-profile/profile-fields';
import { WhatL2Knows } from '@/domains/coaching/what-l2-knows';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from '@/domains/learning-profile/language-setup-return';
import { ttsCache } from '@/platform/audio/tts-cache';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useL2 } from '@/shell/l2-provider';
import { goBack } from '@/shell/navigation';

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
  const edit = requestedEdit;
  const { settings, user, profile, setLearningLanguage, setSettingsPreview } = useL2();
  const { signOut } = useClerk();
  const play = useInteractionSound();
  const save = useMutation(api.domains.identity.settings_interface.save);
  const saveProfile = useMutation(api.domains.learning_profile.interface.update);
  const [tab, setTab] = useState<Tab>('profile');
  const tabButtons = useRef<Partial<Record<Tab, ComponentRef<typeof Pressable> | null>>>({});
  const [interestDraft, setInterestDraft] = useState<string[] | null>(() => edit === 'interests' ? profile?.interests ?? null : null);
  const [viewingKnowledge, setViewingKnowledge] = useState(edit === 'what-l2-knows');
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
    else goBack('/home');
  }

  function close() {
    if (!lock.current) leaveSettings();
  }

  function cancelEdit() {
    if (overlay) overlay.setEdit();
    else router.setParams({ edit: undefined });
  }

  function openEditor(section: ProfileEditSection) {
    if (overlay) overlay.setEdit(section);
    else router.setParams({ edit: section });
  }

  if (profile && edit && isProfileEditSection(edit)) {
    return <EditProfileSection key={`${profile.learningProfileId}:${edit}`} section={edit} profile={profile} onCancel={cancelEdit} />;
  }

  const editingInterests = interestDraft !== null && !!profile;
  const knowledge = viewingKnowledge && !!profile && !editingInterests;
  const subpage = editingInterests || knowledge;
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
  const page = !overlay && width >= 640;

  return <View style={[styles.frame, { backgroundColor: activePalette.background }, page && styles.framePage]}>
      {page && <CollectionPaper glyphs={false} />}
      <View style={[styles.panel, page && styles.panelPage]}>
        <View style={[styles.header, width < 640 && overlay && styles.headerCompact, page && styles.headerPage]}>
          <Label variant="heading" style={page ? styles.headingPage : width < 640 && overlay ? styles.headingCompact : undefined}>{editingInterests ? 'Topics to read about' : knowledge ? 'What L2 knows' : 'Settings'}</Label>
          <View style={page ? undefined : styles.close}><IconButton icon={X} label="Close Settings" size={16} disabled={busy} onPress={close} /></View>
        </View>
        {!subpage && <View accessibilityRole="tablist" accessibilityLabel="Settings panels"
          style={page ? styles.sections : [styles.tabs, { backgroundColor: activePalette.mutedSurface }]}>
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
              style={({ pressed }) => page ? [styles.section, {
                backgroundColor: tab === id ? colors.accentSoft : colors.card, borderColor: tab === id ? colors.accent + '55' : colors.border,
                opacity: pressed ? .8 : 1 }] : [styles.tab, width >= 640 && styles.tabWide, tab === id && styles.tabSelected, { backgroundColor: tab === id ? activePalette.background : 'transparent',
                opacity: pressed ? 0.7 : 1 }]}>
              <Icon size={page ? 16 : width >= 640 ? 14 : 16} color={tab === id ? page ? colors.accent : activePalette.text : activePalette.muted} />
              <Label style={page ? styles.sectionLabel : [styles.tabLabel, width >= 640 && styles.tabLabelWide]}
                color={tab === id ? page ? colors.onAccentSoft : activePalette.text : page ? activePalette.text : activePalette.muted}>{label}</Label>
            </Pressable>
          ))}
        </View>}
        <ScrollView key={editingInterests ? 'interests' : knowledge ? 'knowledge' : tab} style={styles.scroll}
          contentContainerStyle={[styles.content, tab === 'profile' && !subpage && styles.profileContent]}
          keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {editingInterests && <>
            <Label variant="muted">Your interests guide Reading Lab topics and suggested readings.</Label>
            <ReadingInterestFields value={interestDraft} onChange={setInterestDraft} />
          </>}
          {knowledge && <WhatL2Knows learningProfileId={profile.learningProfileId} />}
          {!subpage && tab === 'profile' && <>
            {profile ? <ProfileSummary profile={profile} user={user} onEdit={openEditor}
              onReadingInterests={() => { setError(''); setNotice(''); setInterestDraft(profile.interests); }} /> :
              <View style={{ alignItems: 'center', gap: 16, paddingVertical: 32 }}>
                <Label variant="muted" style={{ textAlign: 'center' }}>Complete your profile to see your summary!</Label>
                <Button label="Get Started" onPress={() => router.replace('/onboarding')} />
              </View>}
            {profile && <Pressable accessibilityRole="button" accessibilityLabel="What L2 knows" disabled={busy}
              onPress={() => { setError(''); setNotice(''); setViewingKnowledge(true); }}
              style={({ pressed }) => [styles.settingCard, styles.knowledgeCard, { backgroundColor: colors.accent + '06', opacity: pressed ? .8 : 1 }]}>
              <Brain size={18} color={colors.accent} />
              <View style={styles.settingCopy}>
                <Label style={styles.settingHeading}>What L2 knows</Label>
                <Label variant="caption" style={styles.settingHint}>See, correct or forget what L2 remembers about you. Export or import it.</Label>
              </View>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy}
              onPress={() => { void run(async () => { await signOut(); overlay?.onClose(); router.replace('/'); }, 'Could not log out. Please try again.'); }}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1, minHeight: 44 }]}>
              <LogOut size={18} color={colors.danger} /><Label color={colors.danger}>Log out</Label>
            </Pressable>
            <View style={[styles.row, { justifyContent: 'center' }]}>
              <Label variant="caption">Made by</Label>
              <Image alt="ooof labs" style={{ width: 112, height: 34 }}
                source={colors.dark ? require('../../../assets/brand/ooof-labs/ooof-labs-white.svg')
                  : require('../../../assets/brand/ooof-labs/ooof-labs-petrol.svg')} />
            </View>
          </>}
          {!subpage && tab === 'theme' && <AppearancePicker mode={mode} color={accent}
            onModeChange={setDraftMode} onColorChange={setDraftColor} disabled={busy} />}
          {!subpage && tab === 'voice' && <>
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
          {!subpage && tab === 'language' && <View style={styles.settingsGroup}>
            <Label style={styles.settingHeading}>Language Workspace</Label>
            <View style={[styles.settingCard, styles.languageCard, { backgroundColor: colors.accent + '06' }]}>
              <LanguageProfileSwitcher appearance="field" align="start" onSelect={changeLanguage} disabled={busy} />
              <Label variant="caption" style={styles.settingHint}>Each language has its own learning profile, history, and settings.</Label>
            </View>
            {profile && <CheckInSetting learningProfileId={profile.learningProfileId} enabled={profile.l2CheckIns} disabled={busy} />}
          </View>}
        </ScrollView>

        {error ? <Label color={activePalette.danger} accessibilityLiveRegion="assertive" style={styles.error}>{error}</Label> : null}
        {notice ? <Label color={activePalette.success} accessibilityLiveRegion="polite" style={styles.error}>{notice}</Label> : null}
        {knowledge && <View style={[styles.footer, { borderColor: colors.border }]}>
          <Button label="Back" variant="ghost" onPress={() => {
            setError(''); setNotice(''); setViewingKnowledge(false);
            if (edit === 'what-l2-knows') cancelEdit();
          }} />
        </View>}
        {editingInterests && <View style={[styles.footer, { borderColor: colors.border }]}>
          <Button label="Back" variant="ghost" disabled={busy} onPress={() => { setError(''); setInterestDraft(null); }} />
          <Button label={busy ? 'Saving…' : 'Save interests'} disabled={busy} onPress={() => void run(async () => {
            await saveProfile({ learningProfileId: profile.learningProfileId, interests: interestDraft });
            play('notification.success');
            setInterestDraft(null);
            setNotice('Topics saved');
          }, 'Could not save reading interests. Please try again.')} />
        </View>}
        {!subpage && (tab === 'theme' || tab === 'voice' || accountChanged || profileChanged) && <View style={[styles.footer, styles.saveFooter, width < 640 && overlay && styles.footerCompact, { borderColor: activePalette.border }]}>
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

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' },
  centeredOverlay: { justifyContent: 'center', alignItems: 'center', padding: 16 },
  sheet: { width: '100%', height: '92%', maxHeight: 680, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  dialog: { maxWidth: 448, height: '100%', borderWidth: 1, borderTopLeftRadius: 10, borderTopRightRadius: 10, borderBottomLeftRadius: 10, borderBottomRightRadius: 10,
    boxShadow: '0 10px 15px -3px #0000001a, 0 4px 6px -4px #0000001a' },
  frame: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  panel: { width: '100%', maxWidth: 448, flex: 1, minHeight: 0, paddingHorizontal: 24 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center' },
  headerCompact: { justifyContent: 'center' },
  headingCompact: { marginTop: 10 },
  handle: { position: 'absolute', top: 8, alignSelf: 'center', width: 40, height: 6, borderRadius: 3, opacity: .25 },
  close: { position: 'absolute', top: 10, right: -14 },
  framePage: { justifyContent: 'flex-start' },
  panelPage: { maxWidth: uiLayout.collectionWidth, paddingHorizontal: uiLayout.mobileGutter },
  headerPage: { minHeight: 64, paddingTop: space.md, paddingBottom: space.sm, gap: space.md },
  headingPage: { ...type.display, flex: 1 },
  sections: { flexDirection: 'row', gap: space.sm, paddingTop: space.xs },
  section: { flex: 1, minWidth: 0, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
    paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: 1 },
  sectionLabel: { ...type.label, fontSize: 14 },
  tabs: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderRadius: 12, padding: 4, gap: 2 },
  tab: { flex: 1, paddingVertical: 6, gap: 2, minHeight: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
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
  settingCard: { borderRadius: 12, padding: 12 },
  settingCopy: { flex: 1, minWidth: 0 },
  soundCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  knowledgeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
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

function CheckInSetting({ learningProfileId, enabled, disabled }: {
  learningProfileId: Id<'learningProfiles'>; enabled: boolean; disabled: boolean;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const save = useMutation(api.domains.learning_profile.interface.update);
  const [pending, setPending] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const on = pending ?? enabled;
  const busy = disabled || pending !== null;
  async function toggle() {
    if (busy) return;
    play('interaction.toggle');
    setPending(!on);
    setFailed(false);
    try { await save({ learningProfileId, l2CheckIns: !on }); }
    catch { setFailed(true); }
    finally { setPending(null); }
  }
  return <View style={[styles.settingCard, styles.soundCard, { backgroundColor: colors.accent + '06' }]}>
    <View style={styles.settingCopy}>
      <Label style={styles.settingHeading}>L2 checks in</Label>
      <Label variant="caption" style={styles.settingHint}>During a Challenge, L2 may write first when you miss a day or the deadline is close. Once a day at most, between 10:00 and 20:00.</Label>
      {failed && <Label variant="caption" color={colors.danger} accessibilityLiveRegion="polite">Couldn’t save this. Try again.</Label>}
    </View>
    <Pressable accessibilityRole="switch" accessibilityLabel="L2 checks in"
      aria-checked={on} accessibilityState={{ checked: on, disabled: busy }} disabled={busy}
      onPress={() => void toggle()}
      style={({ pressed }) => [styles.soundSwitch, { opacity: busy ? .5 : pressed ? .8 : 1 }]}>
      <View style={[styles.switchTrack, { backgroundColor: on ? colors.accent : colors.border, alignItems: on ? 'flex-end' : 'flex-start' }]}>
        <View style={[styles.switchThumb, { backgroundColor: colors.dark ? on ? colors.onAccent : colors.text : colors.background }]} />
      </View>
    </Pressable>
  </View>;
}
