import { DEFAULT_THEME_COLOR, THEME_COLORS, isThemeColor, type ThemeColor } from '@/platform/browser/theme-colors';
import { useClerk } from '@clerk/expo';
import { Image } from 'expo-image';
import { useMutation } from 'convex/react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react-native';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { DEFAULT_VOICE, VOICES } from '@/platform/audio/tts-config';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { destinationById } from '@shared/learning-profile/goal';
import { interestSubjects } from '@shared/learning-profile/interest_catalog';
import { levelName, overallLevelScore } from '@shared/learning-profile/learner_level';
import { COACH_STYLES } from '@shared/learning-profile/profile_options';
import { isProfileEditSection, type ProfileEditSection } from '@/domains/learning-profile/profile-sections';
import { Segmented } from '@/components/segmented';
import { palette, type Appearance } from '@/theme/appearance';
import { CircleButton, Label, useColors } from '@/components/ui';
import { uiLayout } from '@/theme/layout';
import { space, type } from '@/theme/tokens';
import { EditProfileSection } from '@/domains/learning-profile/profile-settings';
import { VoiceFields } from '@/domains/learning-profile/profile-fields';
import { WhatL2Knows } from '@/domains/coaching/what-l2-knows';
import { ttsCache } from '@/platform/audio/tts-cache';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { haptic } from '@/platform/haptics';
import { enablePush, openPushSettings, pushAvailable, pushPermission, type PushPermission } from '@/platform/notifications/push';
import { Avatar } from '@/shell/account-menu';
import { useL2 } from '@/shell/l2-provider';
import { goBack } from '@/shell/navigation';
import { SettingsGroup, SettingsRow } from './settings-list';
import { UsageCosts } from './usage-costs';

type Subpage = 'voice' | 'knowledge' | 'costs';
const appearanceOptions = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;
const speedLabels = { slow: 'Slow', normal: 'Normal', fast: 'Fast' } as const;

export function SettingsScreen() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { profile } = useL2();
  const [subpage, setSubpage] = useState<Subpage | undefined>(edit === 'what-l2-knows' ? 'knowledge' : undefined);

  function closeEditor() { router.setParams({ edit: undefined }); }

  if (profile && edit && isProfileEditSection(edit)) {
    return <EditProfileSection key={`${profile.learningProfileId}:${edit}`} section={edit} profile={profile} onCancel={closeEditor} />;
  }
  return <SettingsList subpage={subpage} setSubpage={next => {
    setSubpage(next);
    if (!next && edit) closeEditor();
  }} />;
}

function SettingsList({ subpage, setSubpage }: { subpage?: Subpage; setSubpage: (next?: Subpage) => void }) {
  const p = useColors();
  const { settings, user, profile, setSettingsPreview } = useL2();
  const { signOut } = useClerk();
  const play = useInteractionSound();
  const saveSettings = useMutation(api.domains.identity.settings_interface.save);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [draftMode, setDraftMode] = useState<Appearance>();
  const [draftColor, setDraftColor] = useState<ThemeColor>();
  const [draftSound, setDraftSound] = useState<boolean>();
  const storedMode: Appearance = settings?.theme === 'light' || settings?.theme === 'dark' ? settings.theme : 'system';
  const storedColor = isThemeColor(settings?.themeColor) ? settings.themeColor : DEFAULT_THEME_COLOR;
  const mode = draftMode ?? storedMode;
  const accent = draftColor ?? storedColor;
  const sound = draftSound ?? settings?.soundEffectsEnabled !== false;

  useFocusEffect(useCallback(() => {
    setSettingsPreview({ mode: draftMode, color: draftColor, sound: draftSound });
    return () => setSettingsPreview(null);
  }, [draftColor, draftMode, draftSound, setSettingsPreview]));
  useEffect(() => { if (draftMode === storedMode) setDraftMode(undefined); }, [draftMode, storedMode]);
  useEffect(() => { if (draftColor === storedColor) setDraftColor(undefined); }, [draftColor, storedColor]);
  useEffect(() => { if (draftSound === (settings?.soundEffectsEnabled !== false)) setDraftSound(undefined); }, [draftSound, settings?.soundEffectsEnabled]);

  function apply(change: { theme?: Appearance; themeColor?: ThemeColor; soundEffectsEnabled?: boolean }, revert: () => void) {
    setError('');
    saveSettings(change).catch(() => {
      revert();
      play('notification.error');
      haptic('error');
      setError('Could not save that change. Try again.');
    });
  }

  function close() { goBack('/home'); }
  function edit(section: ProfileEditSection) { haptic('light'); router.setParams({ edit: section }); }
  function open(next: Subpage) { haptic('light'); play('navigation.forward'); setError(''); setSubpage(next); }

  const title = subpage === 'voice' ? 'Voice' : subpage === 'knowledge' ? 'What L2 knows' : subpage === 'costs' ? 'Usage & costs' : 'Settings';
  const header = <View style={styles.header}>
    {subpage ? <CircleButton icon={ChevronLeft} label="Back to Settings" onPress={() => { play('navigation.backward'); setSubpage(); }} />
      : <Label variant="title" style={styles.title}>{title}</Label>}
    {subpage && <Label variant="heading" style={styles.subTitle} numberOfLines={1}>{title}</Label>}
    {!subpage && <CircleButton label="Close Settings" onPress={close} />}
  </View>;

  let body: ReactNode;
  if (subpage === 'costs') {
    body = <UsageCosts />;
  } else if (subpage === 'knowledge' && profile) {
    body = <WhatL2Knows learningProfileId={profile.learningProfileId} />;
  } else if (subpage === 'voice' && profile) {
    body = <VoicePage profile={profile} />;
  } else {
    const language = profile ? LANGUAGES[profile.learningLanguage] : undefined;
    const coach = profile ? COACH_STYLES.find(item => item.id === profile.coachStyle) : undefined;
    const voice = VOICES.find(item => item.id === (profile?.voice ?? DEFAULT_VOICE));
    const speed = profile?.speed === 'slow' || profile?.speed === 'fast' ? profile.speed : 'normal';
    body = <>
      <SettingsGroup>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit name, ${user?.displayName ?? ''}`} onPress={() => edit('name')}
          style={({ pressed }) => [styles.account, { backgroundColor: pressed ? p.text + '0d' : 'transparent' }]}>
          <Avatar size={52} />
          <View style={styles.fill}>
            <Label style={styles.name} numberOfLines={1}>{user?.displayName || 'Learner'}</Label>
            {!!user?.email && <Label variant="caption" numberOfLines={1}>{user.email}</Label>}
          </View>
        </Pressable>
        <SettingsRow label="Birth year" value={user?.birthYear?.toString() ?? 'Add'} onPress={() => edit('birthYear')} />
      </SettingsGroup>

      {profile && language ? <SettingsGroup title={`Learning ${language.label}`}>
        <SettingsRow label="Language" value={`${language.flag} ${language.label}`} onPress={() => edit('language')} />
        <SettingsRow label="Level" value={profile.level ? levelName(overallLevelScore(profile.level)) : 'Not set'} onPress={() => edit('level')} />
        <SettingsRow label="Interests" value={interestSubjects(profile.interests).slice(0, 2).join(', ')} onPress={() => edit('interests')} />
        <SettingsRow label="Goal" value={profile.goal ? destinationById(profile.goal.destination).label : undefined} onPress={() => edit('goal')} />
      </SettingsGroup> : <SettingsGroup title="Learning">
        <SettingsRow label="Finish setting up" onPress={() => router.replace('/onboarding')} />
      </SettingsGroup>}

      {profile && <SettingsGroup title="How L2 talks">
        <SettingsRow label="Persona" value={coach?.title ?? 'Regular'} onPress={() => edit('coachStyle')} />
        <SettingsRow label="Voice" value={`${voice?.label ?? 'Default'} · ${speedLabels[speed]}`} onPress={() => open('voice')} />
      </SettingsGroup>}

      {profile && <Notifications learningProfileId={profile.learningProfileId} enabled={profile.l2CheckIns} onError={setError} />}

      <SettingsGroup title="App">
        <SettingsRow label="Appearance">
          <Segmented label="Appearance" options={appearanceOptions} value={mode} onChange={next => {
            haptic('selection');
            const before = mode;
            setDraftMode(next);
            apply({ theme: next }, () => setDraftMode(before));
          }} />
        </SettingsRow>
        <SettingsRow label="Accent colour" value={THEME_COLORS.find(item => item.id === accent)?.label}>
          <View accessibilityRole="radiogroup" accessibilityLabel="Accent colour" style={styles.swatches}>
            {THEME_COLORS.map(({ id, label }) => {
              const selected = id === accent;
              return <Pressable key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }}
                hitSlop={4} onPress={() => {
                  if (selected) return;
                  haptic('selection');
                  play('interaction.toggle');
                  const before = accent;
                  setDraftColor(id);
                  apply({ themeColor: id }, () => setDraftColor(before));
                }}
                style={[styles.swatch, { borderColor: selected ? p.text : 'transparent' }]}>
                <View style={[styles.dot, { backgroundColor: palette(p.dark, id).accent }]} />
              </Pressable>;
            })}
          </View>
        </SettingsRow>
        <SettingsRow label="Sound effects" toggle={{ value: sound, onChange: next => {
          haptic('selection');
          setDraftSound(next);
          if (next) play('notification.success');
          apply({ soundEffectsEnabled: next }, () => setDraftSound(!next));
        } }} />
        <AudioCache />
      </SettingsGroup>

      {profile && <SettingsGroup footer="See, correct or forget what L2 remembers about you. Export or import it.">
        <SettingsRow label="What L2 knows" onPress={() => open('knowledge')} />
      </SettingsGroup>}

      <SettingsGroup footer="What the AI behind L2 has cost, per conversation and in total.">
        <SettingsRow label="Usage & costs" onPress={() => open('costs')} />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow label={leaving ? 'Logging out…' : 'Log out'} tone="danger" disabled={leaving} onPress={() => {
          setLeaving(true);
          signOut().then(() => router.replace('/')).catch(() => { setLeaving(false); setError('Could not log out. Try again.'); });
        }} />
      </SettingsGroup>

      <View style={styles.credit}>
        <Label variant="caption">Made by</Label>
        <Image alt="ooof labs" style={{ width: 112, height: 34 }}
          source={p.dark ? require('../../../assets/brand/ooof-labs/ooof-labs-white.svg')
            : require('../../../assets/brand/ooof-labs/ooof-labs-petrol.svg')} />
      </View>
    </>;
  }

  return <View style={[styles.frame, { backgroundColor: p.background }]}>
    <View style={styles.column}>
      {header}
      {error ? <Label color={p.danger} accessibilityLiveRegion="assertive" style={styles.error}>{error}</Label> : null}
      <ScrollView key={subpage ?? 'list'} style={styles.fill} contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
        {body}
      </ScrollView>
    </View>
  </View>;
}


function VoicePage({ profile }: { profile: NonNullable<ReturnType<typeof useL2>['profile']> }) {
  const p = useColors();
  const saveProfile = useMutation(api.domains.learning_profile.interface.update);
  const [voice, setVoice] = useState(profile.voice ?? DEFAULT_VOICE);
  const [speed, setSpeed] = useState<'slow' | 'normal' | 'fast'>(profile.speed === 'slow' || profile.speed === 'fast' ? profile.speed : 'normal');
  const [error, setError] = useState('');
  function save(change: { voice?: string; speed?: 'slow' | 'normal' | 'fast' }, revert: () => void) {
    setError('');
    saveProfile({ learningProfileId: profile.learningProfileId, ...change }).catch(() => { revert(); setError('Could not save that change. Try again.'); });
  }
  return <View style={styles.page}>
    <VoiceFields voice={voice} speed={speed} language={profile.learningLanguage}
      onVoice={next => { if (next === voice) return; haptic('selection'); const before = voice; setVoice(next); save({ voice: next }, () => setVoice(before)); }}
      onSpeed={next => { if (next === speed) return; haptic('selection'); const before = speed; setSpeed(next); save({ speed: next }, () => setSpeed(before)); }} />
    {error ? <Label color={p.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
  </View>;
}

function Notifications({ learningProfileId, enabled, onError }: {
  learningProfileId: Id<'learningProfiles'>; enabled: boolean; onError: (message: string) => void;
}) {
  const save = useMutation(api.domains.learning_profile.interface.update);
  const register = useMutation(api.domains.notifications.interface.registerDevice);
  const [pending, setPending] = useState<boolean | null>(null);
  const [permission, setPermission] = useState<PushPermission>('unavailable');
  useEffect(() => {
    let active = true;
    const read = () => void pushPermission().then(next => { if (active) setPermission(next); });
    read();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') read(); });
    return () => { active = false; subscription.remove(); };
  }, []);
  const askable = permission === 'undetermined';
  return <SettingsGroup title={pushAvailable ? 'Notifications' : 'Messages'}
    footer={`L2 writes first when you miss a Challenge day, a Challenge is about to end, or you've been away for a few days. Once a day at most, around when you usually talk, and never after you've practised that day.${pushAvailable ? ' Reply right from the notification.' : ''}`}>
    {pushAvailable && <SettingsRow label="Allow notifications" value={permission === 'granted' ? 'On' : 'Off'} disabled={permission === 'unavailable'}
      detail={askable ? 'Tap and your iPhone will ask you.' : permission === 'denied' ? 'Off for L2 in iPhone Settings. Tap to open them.' : undefined}
      onPress={() => {
        haptic('light');
        if (!askable) openPushSettings();
        else enablePush(register).then(setPermission).catch(() => onError('Could not turn on notifications. Try again.'));
      }} />}
    <SettingsRow label="Messages from L2" disabled={pending !== null} toggle={{ value: pending ?? enabled, onChange: next => {
      haptic('selection');
      setPending(next);
      save({ learningProfileId, l2CheckIns: next })
        .then(() => next ? enablePush(register).then(setPermission) : undefined)
        .catch(() => onError('Could not change messages from L2. Try again.'))
        .finally(() => setPending(null));
    } }} />
  </SettingsGroup>;
}

function AudioCache() {
  const [stats, setStats] = useState<Awaited<ReturnType<typeof ttsCache.getStats>>>();
  const [clearing, setClearing] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void ttsCache.getStats().then(value => { if (active) setStats(value); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const size = stats ? `${(stats.estimatedSize / 1024 / 1024).toFixed(1)} MB` : failed ? 'Unavailable' : '…';
  return <SettingsRow label="Saved pronunciations"
    detail={stats?.count ? `${stats.count} saved · ${size}. Tap to clear.` : stats ? 'Nothing saved yet.' : undefined}
    value={clearing ? 'Clearing…' : stats?.count ? 'Clear' : undefined}
    disabled={clearing || !stats?.count}
    onPress={stats?.count ? () => {
      setClearing(true);
      ttsCache.clear().then(() => ttsCache.getStats()).then(setStats).catch(() => setFailed(true)).finally(() => setClearing(false));
    } : undefined} />;
}

const styles = StyleSheet.create({
  frame: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: uiLayout.collectionWidth, minHeight: 0 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.md },
  title: { ...type.display, flex: 1, fontSize: 34, lineHeight: 41, letterSpacing: -0.9 },
  subTitle: { flex: 1 },
  error: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  fill: { flex: 1, minWidth: 0 },
  content: { gap: space.xl, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xxl },
  page: { gap: space.lg },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  name: { fontFamily: 'Inter-SemiBold', fontSize: 18, lineHeight: 24 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 26, height: 26, borderRadius: 13 },
  credit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
