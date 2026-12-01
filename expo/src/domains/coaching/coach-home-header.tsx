import { Image } from 'expo-image';
import { useClerk } from '@clerk/expo';
import { router, useFocusEffect } from 'expo-router';
import { ArrowRight, BarChart3, CalendarClock, Check, ChevronDown, ChevronRight, Clock3, House, Inbox, ListChecks, LogOut, Newspaper, Plus, Settings } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Animated, { cancelAnimation, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Label, useColors } from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { LanguageProfileSwitcher } from '@/domains/learning-profile/language-profile-switcher';
import { resolveAdaptivePhrase } from '@l2/domains/learning-profile/adaptive-copy';
import { FEATURES } from '@l2/constants/features';
import { DAYS, formatRange } from '@l2/domains/coach-access/schedule-draft';
import { proficiencyBand } from '@l2/domains/learning-profile/proficiency';
import { MOTION_DURATION, MOTION_EASE_OUT } from '@l2/platform/sensory/motion';
import { useL2 } from '@/shell/l2-provider';
import { TodayActivities } from '@/domains/learning-plan/today-activities';
import { batteryColor } from '@/domains/learning-plan/learning-progress';
import { ExposureForm } from '@/domains/learning-plan/exposure-form';
import { JourneyInvitation } from '@/domains/learning-plan/journey-invitation';
import type { CoachAvailability, HomeData } from './coach-home';
import { desktopHomeLayout } from './home-layout';
import { HomeHeaderOverlay } from './home-header-overlay';
import { ConsistencyHeading, ConsistencyHistory, TodayHeader, TodaySummary, todayAvailability } from './home-header-content';

type Panel = 'today' | 'inbox' | 'profile' | 'schedule' | 'consistency';
const web = Platform.OS === 'web';
const webHeaderControl = web ? { dataSet: { l2HeaderControl: '' } } : {};
const webHeaderLanguage = web ? { dataSet: { l2HeaderLanguage: '' } } : {};
const webTodayControl = web ? { dataSet: { l2TodayControl: '' } } : {};
const headerControls = ':is([data-l2-header-control], [data-l2-header-language] > [role="button"])';
const todayColors = ['#e35d68', '#568ffa', '#39b77a'] as const;
const ringCircumference = 2 * Math.PI * 13;

function todayStatusColor(progress: number) {
  const clamped = progress > 0 ? Math.min(progress, 1) : 0;
  const segment = clamped <= 0.5 ? 0 : 1;
  const from = todayColors[segment];
  const to = todayColors[segment + 1];
  const weight = clamped * 2 - segment;
  const channels = [1, 3, 5].map(offset => {
    const start = Number.parseInt(from.slice(offset, offset + 2), 16);
    const end = Number.parseInt(to.slice(offset, offset + 2), 16);
    return Math.round(start + (end - start) * weight).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`;
}

export function CoachHomeHeader({ data, now, availability, onHistory, historyDisabled, onHome, onProgress, onUtilityOpen, historyTrigger, conversationLabel, completion, turnStatus, newConversation, onSettings, onCatchUp }: {
  data: HomeData | null | undefined;
  now: number;
  availability?: CoachAvailability;
  onHistory: () => void;
  historyDisabled?: boolean;
  onHome?: () => void;
  onProgress?: () => void;
  conversationLabel?: string;
  completion?: string;
  turnStatus?: { used: number; limit: number; finished?: boolean };
  newConversation?: boolean;
  onSettings?: () => void;
  onCatchUp?: () => void;
  onUtilityOpen: () => void;
  historyTrigger?: RefObject<ComponentRef<typeof View> | null>;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const { width } = useWindowDimensions();
  const compact = width < 640;
  const morphUtilities = web && !compact;
  const narrow = width < 375;
  const { user, profile } = useL2();
  const { signOut } = useClerk();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [exposureOpen, setExposureOpen] = useState(false);
  const [savingExposure, setSavingExposure] = useState(false);
  const exposureSaving = useRef(false);
  const afterPanel = useRef<(() => void) | null>(null);
  const todayTrigger = useRef<ComponentRef<typeof View>>(null);
  const batteryTrigger = useRef<ComponentRef<typeof View>>(null);
  const exposureTrigger = useRef<ComponentRef<typeof View>>(null);
  const profileTrigger = useRef<ComponentRef<typeof View>>(null);
  const scheduleTrigger = useRef<ComponentRef<typeof View>>(null);
  const inboxTrigger = useRef<ComponentRef<typeof View>>(null);
  const [lastPanel, setLastPanel] = useState<Panel>('profile');
  const [error, setError] = useState('');
  const reduced = useReducedMotion();
  const celebration = useSharedValue(0);
  const unfinishedPulse = useSharedValue(0);
  const celebrateStyle = useAnimatedStyle(() => ({ transform: [
    { scaleX: 1 + celebration.get() * .07 }, { scaleY: 1 - celebration.get() * .04 },
  ] }));
  const pulseStyle = useAnimatedStyle(() => ({ opacity: unfinishedPulse.get() * .35 + .16,
    transform: [{ scale: 1 + unfinishedPulse.get() * .15 }] }));
  const schedulePlan = data?.learningPlan.plan;
  const shouldPulse = !onHome && Boolean(schedulePlan && !schedulePlan.needsPublish && schedulePlan.completedCount < schedulePlan.totalCount);
  useEffect(() => {
    if (!completion || reduced) return;
    celebration.set(withSequence(withTiming(1, { duration: 125 }), withTiming(0, { duration: 155 })));
    return () => { cancelAnimation(celebration); celebration.set(0); };
  }, [celebration, completion, reduced]);
  useEffect(() => {
    if (!shouldPulse || reduced) return;
    unfinishedPulse.set(withRepeat(withSequence(withDelay(900, withTiming(1, { duration: 320 })), withTiming(0, { duration: 420 })), 2));
    return () => { cancelAnimation(unfinishedPulse); unfinishedPulse.set(0); };
  }, [reduced, shouldPulse, unfinishedPulse]);
  useFocusEffect(useCallback(() => () => { setExposureOpen(false); setPanel(null); }, []));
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
  const todayText = ready || completion ? '#111923' : colors.text;
  const todayColor = completion ? todayColors[2] : ready ? todayStatusColor(progress) : colors.mutedSurface;
  const copy = (id: Parameters<typeof resolveAdaptivePhrase>[0]) =>
    resolveAdaptivePhrase(id, profile.learningLanguage, profile.proficiencyLevel).text;
  const titles: Record<Panel, string> = {
    inbox: copy('home.inboxTitle'),
    today: 'Your day',
    profile: user?.displayName || 'Your profile',
    schedule: 'Our practice week',
    consistency: copy('consistency.title'),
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
  const openProgress = onProgress ?? (() => router.push({ pathname: '/plan', params: { view: 'progress' } }));
  const viewReadings = () => navigate(() => router.push(FEATURES.DAILY_DELIVERY_ENABLED
    ? '/feed' : { pathname: '/library', params: { tab: 'readings' } }));
  const editPracticeTimes = () => navigate(FEATURES.CALENDAR_GATED_ACCESS_ENABLED
    ? () => router.push({ pathname: '/onboarding', params: { edit: 'coachSchedule' } })
    : openSettings);
  const schedule = availability?.schedule;
  const slots = schedule?.weeklySlots ?? [];

  const avatarImage = user?.imageUrl
    ? <Image source={{ uri: user.imageUrl }} style={styles.avatarImage} accessible={false} alt="" />
    : <Label style={styles.label}>{initials}</Label>;
  const avatar = <Pressable {...webHeaderControl} ref={profileTrigger} accessibilityRole="button" accessibilityLabel="Open profile menu" aria-haspopup="dialog"
    accessibilityState={{ expanded: panel === 'profile' }} onPress={() => open('profile')}
    style={[styles.control, styles.avatar, !compact && styles.wideAvatar,
      { borderColor: colors.border, backgroundColor: colors.card }]}>
    {avatarImage}
  </Pressable>;
  const languageControl = <View {...webHeaderLanguage}>
    <LanguageProfileSwitcher align="start" showLabel={compact && !narrow}
      style={compact ? [styles.language, narrow && styles.narrowLanguage] : [styles.control, styles.wideControl,
        { borderColor: colors.border, backgroundColor: colors.card }]} />
  </View>;
  const inbox = FEATURES.DAILY_DELIVERY_ENABLED && <Pressable {...webHeaderControl} ref={inboxTrigger} accessibilityRole="button" accessibilityLabel={unread ? `Inbox, ${unread} unread` : 'Inbox'}
    aria-haspopup="dialog" accessibilityState={{ expanded: panel === 'inbox', disabled: !data, busy: data === undefined }} disabled={!data} onPress={() => open('inbox')}
    style={[styles.control, !compact && styles.wideControl, { borderColor: colors.border, backgroundColor: colors.card }]}>
    {compact && data === undefined ? <ActivityIndicator size="small" color={colors.muted} /> : <Inbox size={20} color={colors.text} />}
    {unread > 0 && <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.background }]}>
      <Label color={colors.dark ? colors.text : colors.onNotification} style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Label>
    </View>}
  </Pressable>;
  const ringSize = compact ? 26 : 30;
  const today = <Animated.View style={[compact ? styles.todaySlot : [styles.todaySlotWide, webTodayShadow], celebrateStyle,
    web && { '--today-color': todayColor } as ViewStyle]}>
    <Pressable {...webTodayControl} ref={todayTrigger} accessibilityRole="button" accessibilityLabel={ready ? `Today, ${done} of ${total} activities complete` : 'Today’s activities'}
      aria-haspopup="dialog" accessibilityState={{ expanded: panel === 'today' }} onPress={() => open('today')}
      style={[styles.today, !compact && styles.todayWide, { backgroundColor: todayColor }]}>
      <View style={[styles.ring, { width: ringSize, height: ringSize }]}>
        {shouldPulse && !reduced && <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, pulseStyle,
          { borderColor: todayText, borderWidth: 1, borderRadius: ringSize / 2 }]} />}
        <Svg width={ringSize} height={ringSize} viewBox="0 0 32 32" style={StyleSheet.absoluteFill} accessible={false}>
          <Circle cx={16} cy={16} r={13} stroke={todayText} strokeOpacity={0.23} strokeWidth={2} fill="none" />
          {ready && progress > 0 && <Circle cx={16} cy={16} r={13} stroke={todayText} strokeWidth={2} fill="none"
            strokeDasharray={[ringCircumference, ringCircumference]} strokeDashoffset={ringCircumference * (1 - progress)}
            strokeLinecap="round" transform="rotate(-90 16 16)" />}
        </Svg>
        {complete ? <Check size={13} color={todayText} /> : <ListChecks size={13} color={todayText} />}
      </View>
      <Label color={todayText} style={[styles.label, !compact && styles.todayLabelWide,
        !compact && { borderColor: `${todayText}3d` }]}>Today</Label>
      {ready && <Label color={todayText} style={[styles.number, compact ? styles.todayCount : styles.todayCountWide,
        !compact && { borderColor: `${todayText}3d` }]}>{done}/{total}</Label>}
      {compact && battery !== undefined && <Label color={todayText} style={styles.number}>· {battery}%</Label>}
      <ChevronDown size={compact ? 12 : 13} color={todayText} opacity={0.7} />
    </Pressable>
    {!compact && <Pressable {...webTodayControl} ref={batteryTrigger} accessibilityRole="button" accessibilityLabel={battery === undefined ? 'Language Battery' : `Language Battery, ${battery}%`}
      aria-haspopup="dialog" accessibilityState={{ expanded: panel === 'consistency' }}
      onPress={() => open('consistency')} style={[styles.battery, { backgroundColor: todayColor }]}>
      <Svg width={9} height={9} viewBox="0 0 9 9" style={styles.chinLeft} pointerEvents="none" accessible={false}>
        <Path d="M0 0H9V9A9 9 0 0 0 0 0Z" fill={todayColor} />
      </Svg>
      <Svg width={9} height={9} viewBox="0 0 9 9" style={styles.chinRight} pointerEvents="none" accessible={false}>
        <Path d="M0 0H9A9 9 0 0 0 0 9Z" fill={todayColor} />
      </Svg>
      <Svg width={33} height={16} viewBox="0 0 33 16" accessible={false}>
        <Rect x={1} y={1} width={28} height={14} rx={3} stroke={todayText} strokeWidth={2} fill={todayText} fillOpacity={.14} />
        <Rect x={29} y={5} width={4} height={6} rx={1} fill={todayText} />
        <Rect x={3.5} y={3.5} width={Math.max(1, 23 * (battery ?? 0) / 100)} height={9} rx={1}
          fill={batteryColor(battery ?? 0, colors)} />
      </Svg>
      {battery !== undefined && <Label color={todayText} style={styles.batteryNumber}>{battery}%</Label>}
    </Pressable>}
    {completion && <Animated.View entering={FadeIn} exiting={FadeOut} accessibilityLiveRegion="polite"
      style={[styles.completionBadge, { top: compact ? 49 : 89, backgroundColor: colors.successSoft, borderColor: colors.success }]}>
      <Check size={14} color={colors.onSuccessSoft} />
      <Label variant="caption" color={colors.onSuccessSoft} style={styles.completionText}>{completion}</Label>
    </Animated.View>}
  </Animated.View>;
  const day = data?.learningPlan.localDate;
  const dayLabel = day ? new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${day}T12:00:00Z`)) : undefined;
  const utility = lastPanel === 'profile'
    || (lastPanel === 'inbox' && FEATURES.DAILY_DELIVERY_ENABLED)
    || (lastPanel === 'schedule' && FEATURES.CALENDAR_GATED_ACCESS_ENABLED) ? lastPanel : null;
  const utilityOpen = utility !== null && panel === utility;
  const utilityContent = <>
    {utility === 'inbox' && <>
      <Label variant="caption">{unread} unread</Label>
      {data?.inboxItems.length ? data.inboxItems.map(item => <Pressable key={item.id} accessibilityRole="link"
        onPress={viewReadings}
        style={({ pressed }) => [styles.inboxRow, { backgroundColor: pressed ? colors.mutedSurface : undefined }] }>
        <View style={[styles.inboxIcon, { backgroundColor: colors.accentSoft }]}><Newspaper size={16} color={colors.accent} /></View>
        <View style={styles.profileIdentity}>
          <Text numberOfLines={1} style={[styles.menuLabel, { color: colors.text }]}>{item.title}</Text>
          <Text numberOfLines={2} style={[styles.preview, { color: colors.muted }]}>{item.preview}</Text>
        </View>
      </Pressable>) : <Label variant="muted">{copy('home.inboxCaughtUp')}</Label>}
      <MenuAction Icon={ArrowRight} label="View all" onPress={viewReadings} />
    </>}
    {utility === 'profile' && (morphUtilities ? level && <ProfileLevelRail level={level} /> : <>
      {level && <View style={[styles.level, { backgroundColor: colors.accentSurface }]}>
        <Label style={styles.menuLabel}>Language level {proficiencyBand(level.currentLevel)}</Label>
        <Label variant="caption">{level.readiness}% toward the next level</Label>
      </View>}
      {onHome && <MenuAction Icon={HomeIcon} label={homeLabel} onPress={() => go(onHome)} />}
      <MenuAction Icon={Clock3} label="Session history" disabled={historyDisabled} onPress={() => go(onHistory)} />
      <MenuAction Icon={BarChart3} label="Learning progress" onPress={() => go(openProgress)} />
      <MenuAction Icon={Settings} label="Settings and profile" onPress={() => go(openSettings)} />
      <MenuAction Icon={LogOut} label="Sign out" danger onPress={() => {
        void signOut().then(close).catch(() => setError('Could not sign out. Try again.'));
      }} />
    </>)}
    {utility === 'schedule' && <>
      <Label variant="muted">I’ll be fully available at these times.</Label>
      <View accessibilityLabel="Practice days" style={styles.scheduleDays}>
        {DAYS.map(day => {
          const selected = slots.some(slot => slot.weekday === day.value);
          return <View key={day.value} accessibilityLabel={day.label + (selected ? ', selected' : '')}
            style={[styles.scheduleDay, { backgroundColor: selected ? colors.accent : colors.mutedSurface }]}>
            <Label variant="caption" color={selected ? colors.onAccent : colors.muted}>{day.narrow}</Label>
          </View>;
        })}
      </View>
      {slots.length ? DAYS.map(day => {
        const times = slots.filter(slot => slot.weekday === day.value).sort((left, right) => left.startMinute - right.startMinute);
        if (!times.length) return null;
        return <View key={day.value} style={[styles.scheduleRow, { borderColor: colors.border }]}>
          <Label style={styles.menuLabel}>{day.label}</Label>
          <View style={styles.scheduleTimes}>{times.map(slot => <Label variant="caption" key={slot.startMinute}
            color={colors.accent} style={[styles.scheduleTime, { backgroundColor: colors.accentSoft }]}>
            {formatRange(slot.startMinute, availability?.policy.slotMinutes ?? 0)}
          </Label>)}</View>
        </View>;
      }) : <Label variant="muted">You haven’t picked regular practice times yet.</Label>}
      {schedule && <Label variant="caption">Times shown in {schedule.timeZone.split('/').at(-1)?.replaceAll('_', ' ')}</Label>}
      <MenuAction Icon={CalendarClock} label={schedule ? 'Change these times' : 'Choose practice times'}
        onPress={editPracticeTimes} />
    </>}
    {error ? <View accessibilityLiveRegion="polite"><Label color={colors.danger}>{error}</Label></View> : null}
  </>;
  return <>
    {web && <style>{`
      [data-l2-today-control]:focus:not(:focus-visible) {
        outline: none;
      }
      [data-l2-today-control]:focus-visible {
        outline: 2px solid var(--today-color);
        outline-offset: 4px;
      }
      @media (prefers-reduced-motion: no-preference) {
        ${headerControls} {
          transition: border-color ${MOTION_DURATION.fast}s cubic-bezier(${MOTION_EASE_OUT.join(',')}),
            box-shadow ${MOTION_DURATION.fast}s cubic-bezier(${MOTION_EASE_OUT.join(',')});
        }
      }
      @media (hover: hover) {
        ${headerControls}:hover:not([aria-disabled="true"]) {
          border-color: color-mix(in oklch, ${colors.text} 18%, ${colors.border});
          box-shadow: 0 5px 14px #11182712;
        }
      }
    `}</style>}
    {compact ? <View style={styles.header}>
      {languageControl}
      {today}
      {inbox}
      {avatar}
    </View> : <View style={[styles.headerBackdrop, webHeaderBlur, { backgroundColor: `${colors.background}e6` }]}>
      <View style={[styles.header, styles.headerWide]}>
      <View style={styles.side}>
        {avatar}
        {languageControl}
        {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <HeaderIcon controlRef={scheduleTrigger} Icon={CalendarClock} label="View practice times" disabled={availability === undefined} onPress={() => open('schedule')} />}
      </View>
      {today}
      <View style={[styles.side, styles.right]}>
        {inbox}
        <HeaderIcon controlRef={historyTrigger} Icon={Clock3} label="Session history" disabled={historyDisabled} onPress={onHistory} />
        <HeaderIcon Icon={Settings} label="Settings and profile" onPress={openSettings} />
        {onHome && <HeaderIcon Icon={HomeIcon} label={homeLabel} onPress={onHome} accented={!newConversation} />}
      </View>
      {turnStatus && turnStatus.limit > 0 && <Label variant="caption" color={turnLimitReached ? colors.danger : colors.accent}
        style={[styles.turnStatus, { backgroundColor: turnLimitReached ? colors.danger + '1a' : colors.accentSoft }]}>
        {turnStatus.used}/{turnStatus.limit}
      </Label>}
      </View>
    </View>}
    {conversationLabel && <View pointerEvents="none" style={[styles.conversationLabel, { backgroundColor: colors.accentSoft }]}>
      <Label variant="caption" color={colors.accent}>{conversationLabel}</Label>
    </View>}
    {!onHome && (FEATURES.CATCH_UP_JOURNEY_ENABLED || FEATURES.EVERYDAY_1000_ENABLED) &&
      <JourneyInvitation learningProfileId={profile.learningProfileId} onCatchUp={onCatchUp} />}
    {lastPanel === 'today' && <HomeHeaderOverlay kind="today" trigger={todayTrigger}
      open={panel === 'today'} title={titles.today} heading={<TodayHeader day={dayLabel} compact={compact} />}
      closeLabel="Close today's activities" onClose={close} onClosed={didClose}>
      <TodaySummary now={now} compact={compact} color={todayColor} progress={progress} count={ready ? `${done}/${total}` : '—'} />
      {data ? <TodayActivities learningProfileId={profile.learningProfileId} overview={data.learningPlan}
        onNavigate={go} onAddTime={() => setExposureOpen(true)} addTimeRef={exposureTrigger} />
        : <Label variant="muted">{data === undefined ? "Loading your activities…" : "Activities are unavailable right now."}</Label>}
      {compact && <View style={[styles.mobileOverview, { borderColor: colors.border }]}>
        <Label style={styles.menuLabel}>Language battery{battery === undefined ? '' : ` · ${battery}%`}</Label>
        <Label variant="caption">{(battery ?? 0) < 35 ? 'A short session will help recharge it.' : (battery ?? 0) < 70
          ? 'A little practice keeps the rhythm going.' : 'Your consistency is looking strong.'}</Label>
        {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <>
          <Label style={styles.menuLabel}>Today’s practice availability</Label>
          <Label variant="caption">{todayAvailability(availability)}</Label>
        </>}
        <MenuAction label="Consistency" Icon={BarChart3} onPress={() => go(() => open('consistency'))} />
        {FEATURES.CALENDAR_GATED_ACCESS_ENABLED && <MenuAction label="Weekly schedule" Icon={CalendarClock} disabled={availability === undefined} onPress={() => go(() => open('schedule'))} />}
      </View>}
      <HomeHeaderOverlay kind="exposure" trigger={exposureTrigger} open={exposureOpen} title="Add time" dismissible={!savingExposure}
        onClose={() => { if (!exposureSaving.current) setExposureOpen(false); }}>
        {data && <ExposureForm learningProfileId={profile.learningProfileId} summary={data.learningPlan.outsideL2} onSavingChange={saving => { exposureSaving.current = saving; setSavingExposure(saving); }} onSaved={() => setExposureOpen(false)} />}
      </HomeHeaderOverlay>
    </HomeHeaderOverlay>}
    {lastPanel === 'consistency' && <HomeHeaderOverlay kind="consistency" trigger={compact ? todayTrigger : batteryTrigger}
      open={panel === 'consistency'} title={titles.consistency} onClose={close} onClosed={didClose} closeLabel="Close consistency history"
      heading={<ConsistencyHeading data={data ?? undefined} title={titles.consistency} batteryLabel={copy('consistency.battery')} />}>
      {data && <ConsistencyHistory data={data} caption={copy('consistency.historyCaption')} />}
    </HomeHeaderOverlay>}
    {utility && (morphUtilities ? <HomeHeaderOverlay key={utility} kind={utility}
      trigger={utility === 'profile' ? profileTrigger : utility === 'schedule' ? scheduleTrigger : inboxTrigger}
      avatar={<View style={styles.railAvatar}>{avatarImage}</View>}
      open={utilityOpen} title={utility === 'profile' ? 'Your language progress' : titles[utility]} onClose={close} onClosed={didClose}>
      {utilityContent}
    </HomeHeaderOverlay> : <Sheet open={utilityOpen} variant="adaptive" title={titles[utility]} onClose={close}
      onClosed={didClose}
      closeLabel={lastPanel === 'profile' ? 'Close profile menu' : undefined}
      heading={lastPanel === 'profile' ? <View style={styles.profileHeading}>
        <View style={[styles.profileAvatar, { backgroundColor: colors.accentSoft }]}>{avatarImage}</View>
        <View style={styles.profileIdentity}>
          <Label variant="heading">{titles.profile}</Label>
          {user?.email && <Label variant="caption">{user.email}</Label>}
        </View>
      </View> : undefined}>
      {utilityContent}
    </Sheet>)}
  </>;
}

function HeaderIcon({ Icon, label, onPress, controlRef, accented, disabled }: { Icon: typeof Inbox; label: string; onPress: () => void; controlRef?: RefObject<ComponentRef<typeof View> | null>; accented?: boolean; disabled?: boolean }) {
  const colors = useColors();
  return <Pressable {...webHeaderControl} ref={controlRef} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled}
    style={[styles.control, styles.wideControl, { borderColor: colors.border, backgroundColor: colors.card }]}>
    <Icon size={20} color={disabled ? colors.muted : accented ? colors.accent : colors.text} />
  </Pressable>;
}

function ProfileLevelRail({ level }: { level: HomeData['learningPlan']['level'] }) {
  const colors = useColors();
  return <View style={styles.rail} accessibilityLabel={`Language level ${proficiencyBand(level.currentLevel)}, ${level.readiness}% toward the next level`}>
    <Label variant="caption" style={styles.railCaption}>Current</Label>
    <Label style={styles.railLabel}>{proficiencyBand(level.currentLevel)}</Label>
    <View style={[styles.railTrack, { backgroundColor: colors.mutedSurface }]}>
      <View style={[styles.railFill, { height: `${level.readiness}%`, backgroundColor: colors.accent }]} />
    </View>
    <Label style={styles.railLabel}>{level.readiness}%</Label>
    <Label variant="caption" style={styles.railCaption}>{level.isMaxLevel ? 'Highest' : 'Next'}</Label>
    <Label style={styles.railLabel}>{proficiencyBand(level.nextLevel)}</Label>
  </View>;
}

function MenuAction({ Icon, label, onPress, danger, disabled }: { Icon: typeof Inbox; label: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const colors = useColors();
  const ink = disabled ? colors.muted : danger ? colors.danger : colors.text;
  return <Pressable accessibilityRole="button" disabled={disabled} style={({ pressed }) => [styles.menuAction,
    { backgroundColor: pressed ? colors.mutedSurface : undefined }]} onPress={onPress}>
    <Icon size={19} color={ink} /><Label color={ink} style={[styles.menuLabel, styles.profileIdentity]}>{label}</Label>
    <ChevronRight size={15} color={colors.muted} />
  </Pressable>;
}

const webHeaderBlur = web ? { backdropFilter: 'blur(24px)' } as ViewStyle : undefined;
const webTodayShadow = web ? { filter: 'drop-shadow(0 4px 10px #00000022)' } as ViewStyle : undefined;

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  headerBackdrop: { zIndex: 10, overflow: 'visible' },
  headerWide: { width: '100%', alignSelf: 'center', alignItems: 'center',
    maxWidth: desktopHomeLayout.headerWidth + 2 * desktopHomeLayout.headerGutter,
    minHeight: desktopHomeLayout.headerRowHeight + 2 * desktopHomeLayout.headerPaddingY,
    paddingHorizontal: desktopHomeLayout.headerGutter, paddingVertical: desktopHomeLayout.headerPaddingY, gap: 20 },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  conversationLabel: { alignSelf: 'flex-start', marginLeft: 16, marginVertical: 4, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  turnStatus: { position: 'absolute', bottom: 0, right: 32, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 2 },
  completionBadge: { position: 'absolute', minWidth: 190, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, zIndex: 3 },
  completionText: { fontFamily: 'Inter-SemiBold', flexShrink: 1 },
  right: { justifyContent: 'flex-end', gap: 4 },
  language: { minWidth: 70, minHeight: 44, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', gap: 6 },
  narrowLanguage: { width: 44, minWidth: 44, paddingHorizontal: 0, justifyContent: 'center' },
  label: { fontFamily: 'Inter-Bold', fontSize: 12, lineHeight: 16 },
  number: { fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'], fontSize: 11, lineHeight: 15 },
  todaySlot: { flex: 1, alignItems: 'center' },
  todaySlotWide: { alignItems: 'center' },
  today: { minHeight: 44, paddingLeft: 6, paddingRight: 8, borderRadius: 22, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5, boxShadow: '0 4px 14px #0002' },
  todayWide: { minHeight: 52, zIndex: 1, gap: 0, paddingLeft: 11, paddingRight: 16, borderRadius: 28, boxShadow: 'none' },
  todayCount: { paddingLeft: 2 },
  todayLabelWide: { marginLeft: 12, paddingHorizontal: 13, paddingVertical: 2, borderLeftWidth: 1, fontSize: 15, lineHeight: 19 },
  todayCountWide: { paddingLeft: 13, paddingRight: 12, paddingVertical: 2, borderLeftWidth: 1,
    fontFamily: 'Inter-Bold', fontSize: 15, lineHeight: 19 },
  battery: { position: 'absolute', top: 50, width: '64%', minWidth: 104, height: 34, paddingTop: 2,
    borderBottomLeftRadius: 16, borderBottomRightRadius: 16,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  chinLeft: { position: 'absolute', top: 2, right: '100%' },
  chinRight: { position: 'absolute', top: 2, left: '100%' },
  batteryNumber: { fontFamily: 'Inter-Bold', fontVariant: ['tabular-nums'], fontSize: 14, lineHeight: 18 },
  ring: { justifyContent: 'center', alignItems: 'center' },
  control: { width: 42, height: 44, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 10px #1118270b' },
  wideControl: { width: 50, height: 50, borderRadius: 25 },
  wideAvatar: { width: 54, height: 54, borderRadius: 27, padding: 4 },
  avatar: { borderRadius: 25, overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%', borderRadius: 26 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 21, paddingHorizontal: 3, borderWidth: 2, borderRadius: 11, alignItems: 'center' },
  badgeText: { fontFamily: 'Inter-Bold', fontSize: 10, lineHeight: 16 },
  profileHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  railAvatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rail: { alignItems: 'center', gap: 4, paddingTop: 16, paddingBottom: 16 },
  railCaption: { fontSize: 8, textTransform: 'uppercase', lineHeight: 12 },
  railLabel: { fontFamily: 'Inter-Bold', fontSize: 12, lineHeight: 15 },
  railTrack: { height: 90, width: 5, borderRadius: 4, justifyContent: 'flex-end', marginTop: 4, marginBottom: 4 },
  railFill: { width: 5, borderRadius: 4 },
  scheduleDays: { flexDirection: 'row', justifyContent: 'space-between', gap: 4, paddingVertical: 10 },
  scheduleDay: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1 },
  scheduleTimes: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'flex-end' },
  scheduleTime: { borderRadius: 24, paddingHorizontal: 8, paddingVertical: 4 },
  profileAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  profileIdentity: { flex: 1, minWidth: 0 },
  level: { paddingHorizontal: 14, paddingVertical: 12, gap: 4, borderRadius: 16 },
  menuAction: { minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 12, borderRadius: 14 },
  menuLabel: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 19 },
  inboxRow: { minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', padding: 8, gap: 12, borderRadius: 14 },
  inboxIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  preview: { fontFamily: 'Inter-Regular', fontSize: 12, lineHeight: 16 },
  mobileOverview: { borderTopWidth: 1, marginTop: 18, paddingTop: 18, gap: 8 },
});
