import { Image } from 'expo-image';
import { useClerk } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { ArrowRight, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, House, Inbox, ListChecks, LogOut, Newspaper, Plus, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LANGUAGES } from '@l2/domains/learning-profile/languages';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { HeaderButton, Label, PressableScale, useColors } from '@/components/ui';
import type { Palette } from '@/theme/appearance';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { resolveAdaptivePhrase } from '@l2/domains/learning-profile/adaptive-copy';
import { FEATURES } from '@l2/constants/features';
import { DAYS, formatRange } from '@l2/domains/coach-access/schedule-draft';
import { proficiencyBand } from '@l2/domains/learning-profile/proficiency';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { readingsHref, goToTab } from '@/shell/navigation';
import { useL2 } from '@/shell/l2-provider';
import { batteryColor } from '@/domains/learning-plan/learning-progress';
import { lockInDayLabel, useLockIn } from '@/domains/learning-plan/lock-in-card';
import { TodayIsland } from '@/domains/learning-plan/today-island';
import { duration, easing, enter, exit } from '@/theme/motion';
import { control, radius, space, type, useLayoutClass } from '@/theme/tokens';
import type { CoachAvailability, HomeData } from './coach-home';
import { desktopHomeLayout } from './home-layout';
import { HomeHeaderOverlay } from './home-header-overlay';

type Panel = 'inbox' | 'profile' | 'schedule';
type Utility = 'profile' | 'inbox' | 'schedule';
const ringCircumference = 2 * Math.PI * 13;

/**
 * The Today pill reads as a calm status, not an alarm: neutral before the day
 * starts, the learner's accent while in progress, and success when done.
 */
function todayTone(colors: Palette, ready: boolean, progress: number, celebrating: boolean) {
  if (celebrating || (ready && progress >= 1)) return { fill: colors.successSoft, ink: colors.onSuccessSoft, ring: colors.success };
  if (ready && progress > 0) return { fill: colors.accentSoft, ink: colors.onAccentSoft, ring: colors.accent };
  return { fill: colors.card, ink: colors.text, ring: colors.muted };
}

export function CoachHomeHeader({ onBack, onExit, data, now, availability, onHistory, historyDisabled, onHome, onUtilityOpen, historyTrigger, conversationLabel, completion, turnStatus, newConversation, onSettings }: {
  /** A pushed conversation: show a back control where the language control sits on Home. */
  onBack?: () => void;
  /** Something shown in place of Home's welcome: wide windows offer Back to it. */
  onExit?: () => void;
  data: HomeData | null | undefined;
  now: number;
  availability?: CoachAvailability;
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
  const play = useInteractionSound();
  const { compact } = useLayoutClass();
  // Desktop browsers keep language and Session history in the sidebar, so the header stays quiet.
  const sidebarTools = Platform.OS === 'web' && !compact;
  const { user, profile, learningProfileId } = useL2();
  const lockIn = useLockIn(learningProfileId ?? undefined);
  const { signOut } = useClerk();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  const todayTrigger = useRef<ComponentRef<typeof View>>(null);
  const afterPanel = useRef<(() => void) | null>(null);
  const profileTrigger = useRef<ComponentRef<typeof View>>(null);
  const scheduleTrigger = useRef<ComponentRef<typeof View>>(null);
  const inboxTrigger = useRef<ComponentRef<typeof View>>(null);
  const [lastPanel, setLastPanel] = useState<Panel>('profile');
  const [error, setError] = useState('');
  const reduced = useReducedMotion();
  // A completed activity squashes the pill once: rare, earned, under 300ms.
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
  useFocusEffect(useCallback(() => () => { setPanel(null); setTodayOpen(false); }, []));
  if (!profile) return null;
  const initials = (user?.displayName || user?.email || '').trim().split(/[\s._-]+/).slice(0, 2)
    .map(part => part[0]?.toUpperCase()).join('') || 'L2';
  const unread = data?.unreadDelivered ?? 0;
  const battery = data ? Math.round(data.learningPlan.languageBattery) : undefined;
  const level = data?.learningPlan.level;
  const plan = data?.learningPlan.plan;
  const ready = Boolean(plan && !plan.needsPublish);
  const done = plan?.completedCount ?? 0;
  const total = plan?.totalCount ?? 0;
  const progress = !ready ? 0 : total === 0 ? 1 : Math.min(1, done / total);
  const complete = ready && progress === 1;
  const tone = todayTone(colors, ready, progress, Boolean(completion));
  // During a lock-in the pill counts down to the deadline.
  const dayLabel = lockIn?.status === 'active' ? lockInDayLabel(lockIn) : 'Today';
  const copy = (id: Parameters<typeof resolveAdaptivePhrase>[0]) =>
    resolveAdaptivePhrase(id, profile.learningLanguage, profile.proficiencyLevel).text;
  const titles: Record<Panel, string> = {
    inbox: 'Inbox',
    profile: user?.displayName || 'Your profile',
    schedule: 'Our practice week',
  };
  function open(next: Panel) {
    onUtilityOpen();
    setError('');
    setLastPanel(next);
    setPanel(next);
  }
  const close = () => setPanel(null);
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
  const navigate = (action: () => void) => go(() => {
    play('navigation.forward');
    action();
  });
  const openSettings = onSettings ?? (() => router.push('/settings'));
  const turnLimitReached = turnStatus && (turnStatus.finished ?? turnStatus.used >= turnStatus.limit);
  const HomeIcon = newConversation ? Plus : House;
  const homeLabel = newConversation ? 'New conversation' : 'Home';
  const viewReadings = () => navigate(() => goToTab(readingsHref));
  const editPracticeTimes = () => navigate(FEATURES.CALENDAR_GATED_ACCESS_ENABLED
    ? () => router.push({ pathname: '/onboarding', params: { edit: 'coachSchedule' } })
    : openSettings);
  const schedule = availability?.schedule;
  const slots = schedule?.weeklySlots ?? [];

  const avatarImage = user?.imageUrl
    ? <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} accessible={false} alt="" />
    : <Label style={styles.initials}>{initials}</Label>;
  const avatar = <HeaderButton ref={profileTrigger} label="Open profile menu" expanded={panel === 'profile'} onPress={() => open('profile')}>
    {avatarImage}
  </HeaderButton>;
  const inbox = FEATURES.DAILY_DELIVERY_ENABLED && <View>
    <HeaderButton ref={inboxTrigger} icon={Inbox} label={unread ? `Inbox, ${unread} unread` : 'Inbox'} disabled={!data}
      expanded={panel === 'inbox'} onPress={() => open('inbox')} />
    {unread > 0 && <View pointerEvents="none" style={[styles.badge, { backgroundColor: colors.notification, borderColor: colors.background }]}>
      <Label color={colors.onNotification} style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Label>
    </View>}
  </View>;

  const ringSize = compact ? 24 : 28;
  // The pill is today's status; it opens into today's activities in place.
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

  const utility: Utility | null = lastPanel === 'profile'
    || (lastPanel === 'inbox' && FEATURES.DAILY_DELIVERY_ENABLED)
    || (lastPanel === 'schedule' && FEATURES.CALENDAR_GATED_ACCESS_ENABLED) ? lastPanel : null;
  const utilityContent = <>
    {utility === 'inbox' && <>
      <Label variant="caption">{unread} unread</Label>
      {data?.inboxItems.length ? data.inboxItems.map(item => <Pressable key={item.id} accessibilityRole="link"
        onPress={viewReadings}
        style={({ pressed }) => [styles.inboxRow, { backgroundColor: pressed ? colors.mutedSurface : undefined }]}>
        <View style={[styles.inboxIcon, { backgroundColor: colors.accentSoft }]}><Newspaper size={16} color={colors.accent} /></View>
        <View style={styles.fill}>
          <Text numberOfLines={1} style={[styles.menuLabel, { color: colors.text }]}>{item.title}</Text>
          <Text numberOfLines={2} style={[type.caption, { color: colors.muted }]}>{item.preview}</Text>
        </View>
      </Pressable>) : <Label variant="muted">{copy('home.inboxCaughtUp')}</Label>}
      <MenuAction Icon={ArrowRight} label="View all" onPress={viewReadings} />
    </>}
    {utility === 'profile' && <>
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
    </>}
    {utility === 'schedule' && <>
      <Label variant="muted">I’ll be fully available at these times.</Label>
      <View accessibilityLabel="Practice days" style={styles.scheduleDays}>
        {DAYS.map(item => {
          const selected = slots.some(slot => slot.weekday === item.value);
          return <View key={item.value} accessibilityLabel={item.label + (selected ? ', selected' : '')}
            style={[styles.scheduleDay, { backgroundColor: selected ? colors.accent : colors.mutedSurface }]}>
            <Label variant="caption" color={selected ? colors.onAccent : colors.muted}>{item.narrow}</Label>
          </View>;
        })}
      </View>
      {slots.length ? DAYS.map(item => {
        const times = slots.filter(slot => slot.weekday === item.value).sort((left, right) => left.startMinute - right.startMinute);
        if (!times.length) return null;
        return <View key={item.value} style={[styles.scheduleRow, { borderColor: colors.border }]}>
          <Label style={styles.menuLabel}>{item.label}</Label>
          <View style={styles.scheduleTimes}>{times.map(slot => <Label variant="caption" key={slot.startMinute}
            color={colors.accent} style={[styles.scheduleTime, { backgroundColor: colors.accentSoft }]}>
            {formatRange(slot.startMinute, availability?.policy.slotMinutes ?? 0)}
          </Label>)}</View>
        </View>;
      }) : <Label variant="muted">You haven’t picked regular practice times yet.</Label>}
      {schedule && <Label variant="caption">Times shown in {schedule.timeZone.split('/').at(-1)?.replaceAll('_', ' ')}</Label>}
      <MenuAction Icon={CalendarClock} label={schedule ? 'Change these times' : 'Choose practice times'} onPress={editPracticeTimes} />
    </>}
    {error ? <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View> : null}
  </>;

  const back = onBack && <HeaderButton icon={ChevronLeft} label="Back" onPress={onBack} />;
  const wideBack = back || (onExit && <HeaderButton icon={ChevronLeft} label="Back to Home" onPress={onExit} />);
  // On a phone a conversation shown in Home needs its way out where the hand expects it.
  const leave = back || (onHome && <HeaderButton icon={HomeIcon} label={homeLabel} onPress={onHome} />);
  const header = compact ? <View style={styles.header}>
    {leave || <LanguageProfileSwitcher />}
    {today}
    {inbox}
    {avatar}
  </View> : <View style={[styles.header, styles.headerWide]}>
    <View style={styles.side}>
      {wideBack}
      {/* Wide windows keep the account at the foot of the sidebar. */}
      {!wideBack && !sidebarTools && <LanguageProfileSwitcher />}
      {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <HeaderButton ref={scheduleTrigger} icon={CalendarClock} label="View practice times"
        disabled={availability === undefined} onPress={() => open('schedule')} />}
    </View>
    {today}
    <View style={[styles.side, styles.right]}>
      {inbox}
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
    {utility && <HomeHeaderOverlay key={utility} kind={utility}
      trigger={utility === 'profile' ? profileTrigger : utility === 'schedule' ? scheduleTrigger : inboxTrigger}
      open={panel === utility} title={titles[utility]} onClose={close} onClosed={didClose}
      closeLabel={utility === 'profile' ? 'Close profile menu' : undefined}
      heading={utility === 'profile' ? <View style={styles.profileHeading}>
        <View style={[styles.profileAvatar, { backgroundColor: colors.accentSoft }]}>{avatarImage}</View>
        <View style={styles.fill}>
          <Label variant="heading" numberOfLines={1}>{titles.profile}</Label>
          {!!user?.email && <Label variant="caption" numberOfLines={1}>{user.email}</Label>}
        </View>
      </View> : undefined}>
      {utilityContent}
    </HomeHeaderOverlay>}
  </>;
}

function MenuAction({ Icon, label, onPress, danger, disabled }: { Icon: typeof Inbox; label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const colors = useColors();
  const ink = disabled ? colors.muted : danger ? colors.danger : colors.text;
  return <Pressable accessibilityRole="button" disabled={disabled} style={({ pressed }) => [styles.menuAction,
    { backgroundColor: pressed ? colors.mutedSurface : undefined }]} onPress={onPress}>
    <Icon size={19} color={ink} /><Label color={ink} style={[styles.menuLabel, styles.fill]}>{label}</Label>
    <ChevronRight size={15} color={colors.muted} />
  </Pressable>;
}

const styles = StyleSheet.create({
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
  badge: { position: 'absolute', top: -3, right: -3, minWidth: 20, paddingHorizontal: 4, borderWidth: 2, borderRadius: radius.pill, alignItems: 'center' },
  badgeText: { ...type.micro, fontSize: 10, lineHeight: 14 },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  profileAvatar: { width: 48, height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  level: { padding: 14, gap: 6, borderRadius: radius.lg },
  levelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: space.sm },
  levelTrack: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  levelFill: { height: 6, borderRadius: radius.pill },
  scheduleDays: { flexDirection: 'row', justifyContent: 'space-between', gap: space.xs, paddingVertical: 10 },
  scheduleDay: { width: 30, height: 30, borderRadius: radius.pill, justifyContent: 'center', alignItems: 'center' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, justifyContent: 'space-between', paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  scheduleTimes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, justifyContent: 'flex-end' },
  scheduleTime: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: space.xs, overflow: 'hidden' },
  menuAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.md, borderRadius: radius.md },
  menuLabel: { ...type.label, fontSize: 15 },
  inboxRow: { minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', padding: space.sm, gap: space.md, borderRadius: radius.md },
  inboxIcon: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  mobileOverview: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: space.lg, paddingTop: space.lg, gap: space.sm },
});
