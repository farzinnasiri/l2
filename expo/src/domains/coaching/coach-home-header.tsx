import { Image } from 'expo-image';
import { useClerk } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, House, ListChecks, LogOut, Plus, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LANGUAGES } from '@shared/learning-profile/languages';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { CircleButton, HeaderButton, Label, PressableScale, useColors } from '@/components/ui';
import { CoachFace } from './coach-face';
import type { Palette } from '@/theme/appearance';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import { useL2 } from '@/shell/l2-provider';
import { batteryColor } from '@/domains/learning-plan/learning-progress';
import { lockInDayLabel, useLockIn } from '@/domains/learning-plan/lock-in-card';
import { TodayIsland } from '@/domains/learning-plan/today-island';
import { duration, easing, enter, exit } from '@/theme/motion';
import { control, radius, space, type, useLayoutClass } from '@/theme/tokens';
import type { HomeData } from './coach-home';
import { desktopHomeLayout } from './home-layout';
import { HomeHeaderOverlay } from './home-header-overlay';

const ringCircumference = 2 * Math.PI * 13;

function todayTone(colors: Palette, ready: boolean, progress: number, celebrating: boolean) {
  if (celebrating || (ready && progress >= 1)) return { fill: colors.successSoft, ink: colors.onSuccessSoft, ring: colors.success };
  if (ready && progress > 0) return { fill: colors.accentSoft, ink: colors.onAccentSoft, ring: colors.accent };
  return { fill: colors.card, ink: colors.text, ring: colors.muted };
}

export function CoachHomeHeader({ onBack, onExit, data, onHistory, historyDisabled, onHome, onUtilityOpen, historyTrigger, conversationLabel, completion, turnStatus, newConversation, onSettings }: {
  onBack?: () => void;
  onExit?: () => void;
  data: HomeData | null | undefined;
  onHistory: () => void;
  historyDisabled?: boolean;
  onHome?: () => void;
  conversationLabel?: string;
  completion?: string;
  turnStatus?: { used: number; limit: number; finished?: boolean };
  newConversation?: boolean;
  onSettings?: () => void;
  onUtilityOpen: () => void;
  historyTrigger?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const colors = useColors();
  const { compact } = useLayoutClass();
  const sidebarTools = Platform.OS === 'web' && !compact;
  const { user, profile, learningProfileId } = useL2();
  const lockIn = useLockIn(learningProfileId ?? undefined);
  const { signOut } = useClerk();
  const [profileOpen, setProfileOpen] = useState(false);
  const [todayOpen, setTodayOpen] = useState(false);
  const todayTrigger = useRef<ComponentRef<typeof View>>(null);
  const afterPanel = useRef<(() => void) | null>(null);
  const profileTrigger = useRef<ComponentRef<typeof View>>(null);
  const [error, setError] = useState('');
  const reduced = useReducedMotion();
  const celebration = useSharedValue(0);
  const celebrateStyle = useAnimatedStyle(() => ({ transform: [
    { scaleX: 1 + celebration.get() * .06 }, { scaleY: 1 - celebration.get() * .04 },
  ] }));
  useEffect(() => {
    if (!completion || reduced) return;
    celebration.set(withSequence(withTiming(1, { duration: duration.press, easing: easing.out }),
      withTiming(0, { duration: duration.fast, easing: easing.inOut })));
    return () => { cancelAnimation(celebration); celebration.set(0); };
  }, [celebration, completion, reduced]);
  useFocusEffect(useCallback(() => () => { setProfileOpen(false); setTodayOpen(false); }, []));
  if (!profile) return null;
  const initials = (user?.displayName || user?.email || '').trim().split(/[\s._-]+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'L2';
  const battery = data ? Math.round(data.learningPlan.languageBattery) : undefined;
  const level = data?.learningPlan.level;
  const plan = data?.learningPlan.plan;
  const ready = Boolean(plan && !plan.needsPublish);
  const done = plan?.completedCount ?? 0;
  const total = plan?.totalCount ?? 0;
  const progress = !ready ? 0 : total === 0 ? 1 : Math.min(1, done / total);
  const complete = ready && progress === 1;
  const tone = todayTone(colors, ready, progress, Boolean(completion));
  const dayLabel = lockIn?.status === 'active' ? lockInDayLabel(lockIn) : 'Today';
  const profileTitle = user?.displayName || 'Your profile';
  function openProfile() {
    onUtilityOpen();
    setError('');
    setProfileOpen(true);
  }
  const close = () => setProfileOpen(false);
  function didClose() {
    const action = afterPanel.current;
    afterPanel.current = null;
    action?.();
  }
  const go = (action: () => void) => {
    if (afterPanel.current !== null) return;
    afterPanel.current = action;
    close();
  };
  const openSettings = onSettings ?? (() => router.push('/settings'));
  const turnLimitReached = turnStatus && (turnStatus.finished ?? turnStatus.used >= turnStatus.limit);
  const HomeIcon = newConversation ? Plus : House;
  const homeLabel = newConversation ? 'New conversation' : 'Home';

  const avatarImage = user?.imageUrl
    ? <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} accessible={false} alt="" />
    : <Label style={styles.initials}>{initials}</Label>;
  const avatar = <HeaderButton ref={profileTrigger} label="Open profile menu" expanded={profileOpen} onPress={openProfile}>
    {avatarImage}
  </HeaderButton>;
  const ringSize = compact ? 24 : 28;
  const today = <Animated.View style={[compact ? styles.todaySlot : styles.todaySlotWide, celebrateStyle]}>
    <PressableScale ref={todayTrigger} accessibilityRole="button" accessibilityState={{ expanded: todayOpen }}
      accessibilityLabel={`${dayLabel}${ready ? `, ${done} of ${total} done` : ''}. Show today`}
      onPress={() => { onUtilityOpen(); setTodayOpen(true); }}
      contentStyle={[styles.today, !compact && styles.todayWide, { backgroundColor: tone.fill, borderColor: colors.border }]}>
      <View style={[styles.ring, { width: ringSize, height: ringSize }]}>
        <Svg width={ringSize} height={ringSize} viewBox="0 0 32 32" style={StyleSheet.absoluteFill} aria-hidden>
          <Circle cx={16} cy={16} r={13} stroke={tone.ring} strokeOpacity={0.25} strokeWidth={2.5} fill="none" />
          {ready && progress > 0 && <Circle cx={16} cy={16} r={13} stroke={tone.ring} strokeWidth={2.5} fill="none"
            strokeDasharray={[ringCircumference, ringCircumference]} strokeDashoffset={ringCircumference * (1 - progress)}
            strokeLinecap="round" transform="rotate(-90 16 16)" />}
        </Svg>
        {complete ? <Check size={12} color={tone.ink} /> : sidebarTools
          ? <Text style={styles.ringFlag} accessibilityLabel={LANGUAGES[profile.learningLanguage].label}>{LANGUAGES[profile.learningLanguage].flag}</Text>
          : <ListChecks size={12} color={tone.ink} />}
      </View>
      <Text style={[styles.todayLabel, !compact && styles.todayLabelWide, { color: tone.ink }]}>{dayLabel}</Text>
      {ready && <Text style={[styles.count, !compact && styles.countWide, { color: tone.ink, opacity: 0.72 }]}>{done} of {total}</Text>}
      {!compact && battery !== undefined && lockIn?.status !== 'active' && <>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <Svg width={27} height={14} viewBox="0 0 33 16" aria-hidden>
          <Rect x={1} y={1} width={28} height={14} rx={3.5} stroke={tone.ink} strokeOpacity={0.5} strokeWidth={1.5} fill="none" />
          <Path d="M30.5 5.5h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1z" fill={tone.ink} fillOpacity={0.5} />
          {battery > 0 && <Rect x={3} y={3} width={Math.max(2, 24 * battery / 100)} height={10} rx={2} fill={batteryColor(battery, colors)} />}
        </Svg>
        <Text style={[styles.count, styles.countWide, { color: tone.ink, opacity: 0.72 }]}>{battery}%</Text>
      </>}
      <ChevronDown size={14} color={tone.ink} opacity={0.6} />
    </PressableScale>
    {!!completion && <Animated.View entering={enter.rise} exiting={exit.fade} accessibilityLiveRegion="polite"
      style={[styles.completionBadge, { top: compact ? 50 : 64, backgroundColor: colors.successSoft, borderColor: colors.success + '55' }]}>
      <Check size={14} color={colors.onSuccessSoft} />
      <Label variant="caption" color={colors.onSuccessSoft} style={styles.completionText}>{completion}</Label>
    </Animated.View>}
  </Animated.View>;

  const profileMenu = <>
      {level && <View style={[styles.level, { backgroundColor: colors.accentSurface }]}>
        <View style={styles.levelRow}>
          <Label style={styles.menuLabel}>Level {proficiencyBand(level.currentLevel)}</Label>
          <Label variant="caption">{level.isMaxLevel ? 'Highest level' : `Next: ${proficiencyBand(level.nextLevel)}`}</Label>
        </View>
        <View style={[styles.levelTrack, { backgroundColor: colors.mutedSurface }]}>
          <View style={[styles.levelFill, { width: `${level.readiness}%`, backgroundColor: colors.accent }]} />
        </View>
        <Label variant="caption">{level.readiness}% toward the next level</Label>
      </View>}
      <MenuAction Icon={Clock3} label="Session history" disabled={historyDisabled} onPress={() => go(onHistory)} />
      <MenuAction Icon={Settings} label="Settings and profile" onPress={() => go(openSettings)} />
      <MenuAction Icon={LogOut} label="Sign out" danger onPress={() => {
        void signOut().then(close).catch(() => setError('Could not sign out. Try again.'));
      }} />
    {error ? <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View> : null}
  </>;

  const back = onBack && <HeaderButton icon={ChevronLeft} label="Back" onPress={onBack} />;
  const wideBack = back || (onExit && <HeaderButton icon={ChevronLeft} label="Back to Home" onPress={onExit} />);
  const leave = back || (onHome && <HeaderButton icon={HomeIcon} label={homeLabel} onPress={onHome} />);
  // On iPhone a conversation is a pushed page: back, who you're talking to, and the two things you do here.
  const nativeChat = Platform.OS !== 'web' && onBack;
  const header = nativeChat ? <View style={styles.chatBar}>
    <View style={styles.chatSide}><CircleButton icon={ChevronLeft} label="Back" onPress={onBack} /></View>
    <View style={styles.chatTitle} accessible accessibilityRole="header" accessibilityLabel="L2">
      <CoachFace size={30} animated={false} />
      <Text style={[styles.chatName, { color: colors.text }]}>L2</Text>
    </View>
    <View style={[styles.chatSide, styles.chatActions]}>
      <CircleButton icon={Clock3} label="Session history" disabled={historyDisabled} onPress={onHistory} />
      {newConversation && onHome && <CircleButton icon={Plus} label="New conversation" onPress={onHome} />}
    </View>
  </View> : compact ? <View style={styles.header}>
    {leave || <LanguageProfileSwitcher />}
    {today}
    {avatar}
  </View> : <View style={[styles.header, styles.headerWide]}>
    <View style={styles.side}>
      {wideBack}
      {!wideBack && !sidebarTools && <LanguageProfileSwitcher />}
    </View>
    {today}
    <View style={[styles.side, styles.right]}>
      {!sidebarTools && <HeaderButton ref={historyTrigger} icon={Clock3} label="Session history" disabled={historyDisabled} onPress={onHistory} />}
      {onHome && (newConversation || !wideBack) && <HeaderButton icon={HomeIcon} label={homeLabel} onPress={onHome} accented={!newConversation} />}
    </View>
  </View>;

  return <>
    {header}
    {learningProfileId && <TodayIsland open={todayOpen} learningProfileId={learningProfileId} trigger={todayTrigger}
      onClose={() => setTodayOpen(false)} />}
    {(turnStatus && turnStatus.limit > 0) || conversationLabel ? <View style={[styles.meta, !compact && styles.metaWide]} pointerEvents="none">
      {!!conversationLabel && <Label variant="caption" color={colors.accent} style={[styles.chip, { backgroundColor: colors.accentSoft }]}>{conversationLabel}</Label>}
      {turnStatus && turnStatus.limit > 0 && <Label variant="caption" color={turnLimitReached ? colors.danger : colors.accent}
        style={[styles.chip, { backgroundColor: turnLimitReached ? colors.danger + '1a' : colors.accentSoft }]}>
        {turnStatus.used}/{turnStatus.limit} turns
      </Label>}
    </View> : null}
    <HomeHeaderOverlay kind="profile" trigger={profileTrigger}
      open={profileOpen} title={profileTitle} onClose={close} onClosed={didClose}
      closeLabel="Close profile menu"
      heading={<View style={styles.profileHeading}>
        <View style={[styles.profileAvatar, { backgroundColor: colors.accentSoft }]}>{avatarImage}</View>
        <View style={styles.fill}>
          <Label variant="heading" numberOfLines={1}>{profileTitle}</Label>
          {!!user?.email && <Label variant="caption" numberOfLines={1}>{user.email}</Label>}
        </View>
      </View>}>
      {profileMenu}
    </HomeHeaderOverlay>
  </>;
}

function MenuAction({ Icon, label, onPress, danger, disabled }: { Icon: typeof Settings; label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const colors = useColors();
  const ink = disabled ? colors.muted : danger ? colors.danger : colors.text;
  return <Pressable accessibilityRole="button" disabled={disabled} style={({ pressed }) => [styles.menuAction,
    { backgroundColor: pressed ? colors.mutedSurface : undefined }]} onPress={onPress}>
    <Icon size={19} color={ink} /><Label color={ink} style={[styles.menuLabel, styles.fill]}>{label}</Label>
    <ChevronRight size={15} color={colors.muted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  chatBar: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: space.sm },
  chatTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  chatName: { fontFamily: 'Inter-SemiBold', fontSize: 17, lineHeight: 22 },
  chatSide: { width: 88, flexDirection: 'row', alignItems: 'center' },
  chatActions: { justifyContent: 'flex-end' },
  fill: { flex: 1, minWidth: 0 },
  header: { paddingHorizontal: space.lg, paddingVertical: space.sm, flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  headerWide: { width: '100%', alignSelf: 'center', alignItems: 'center',
    maxWidth: desktopHomeLayout.headerWidth + 2 * desktopHomeLayout.headerGutter,
    minHeight: desktopHomeLayout.headerRowHeight + 2 * desktopHomeLayout.headerPaddingY,
    paddingHorizontal: desktopHomeLayout.headerGutter, paddingVertical: desktopHomeLayout.headerPaddingY, gap: space.xl },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  right: { justifyContent: 'flex-end' },
  meta: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, marginBottom: space.xs },
  metaWide: { alignSelf: 'center', width: '100%', maxWidth: desktopHomeLayout.headerWidth, paddingHorizontal: 0 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden' },
  completionBadge: { position: 'absolute', minWidth: 190, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 5, zIndex: 3 },
  completionText: { fontFamily: 'Inter-SemiBold', flexShrink: 1 },
  initials: { ...type.label, fontSize: 13 },
  todaySlot: { flex: 1, alignItems: 'center' },
  todaySlotWide: { alignItems: 'center' },
  today: { minHeight: control.icon, paddingLeft: 10, paddingRight: space.md, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  todayWide: { minHeight: 48, paddingLeft: 10, paddingRight: space.md, gap: 10, zIndex: 1 },
  divider: { width: StyleSheet.hairlineWidth, height: 18 },
  todayLabel: { ...type.label, fontSize: 14, lineHeight: 18 },
  todayLabelWide: { fontSize: 16, lineHeight: 20 },
  count: { ...type.label, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  countWide: { fontSize: 16, lineHeight: 20 },
  ring: { justifyContent: 'center', alignItems: 'center' },
  ringFlag: { fontSize: 13, lineHeight: 16 },
  avatarImage: { width: '100%', height: '100%' },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  profileAvatar: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  level: { padding: 14, gap: 6, borderRadius: radius.lg },
  levelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  levelTrack: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  levelFill: { height: 6, borderRadius: radius.pill },
  menuAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.md, borderRadius: radius.md },
  menuLabel: { ...type.label, fontSize: 15 },
  mobileOverview: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.lg, paddingTop: space.lg, gap: space.sm },
});
