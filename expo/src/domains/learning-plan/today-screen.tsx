import { useQuery } from 'convex/react';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { ChevronRight, History } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { DaySky, daySky, daySlot } from '@/components/day-sky';
import { Sheet } from '@/components/sheet';
import { Label, Waiting, useColors } from '@/components/ui';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { useSpeaking } from '@/platform/sensory/l2-face/use-speaking';
import { CarryOn } from '@/domains/coaching/carry-on';
import { TabBarFade } from '@/components/tab-screen';
import { enter } from '@/theme/motion';
import Animated from 'react-native-reanimated';
import { CoachHistory } from '@/domains/coaching/coach-history';
import { selectHomeCompanionExpression, selectHomeGreeting } from '@/domains/coaching/chat-home-model';
import { fillGreetingPlaceholders, resolveChatHomeGreeting } from '@/domains/coaching/chat-home-greeting-copy';
import { haptic } from '@/platform/haptics';
import { Avatar } from '@/shell/account-menu';
import { openComposer } from '@/shell/quick-composer';
import { useL2 } from '@/shell/l2-provider';
import { radius, space } from '@/theme/tokens';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { destinationById, monthInWords } from '@shared/learning-profile/goal';
import { levelName } from '@shared/learning-profile/learner_level';
import { ExposureForm } from './exposure-form';
import { TodayActivities, TodayPlaceholder } from './today-activities';
import { useZoneInvitation } from '@/domains/zone/use-zone-invitation';
import { ZoneButton } from '@/domains/zone/zone-button';

const SCENE = 284;
const SCENE_SINK = 28;
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function TodayScreen() {
  const { profile, learningProfileId } = useL2();
  if (!profile || !learningProfileId) return <Waiting label="Opening today…" />;
  return <Today learningProfileId={learningProfileId} />;
}

function Today({ learningProfileId }: { learningProfileId: Id<'learningProfiles'> }) {
  const router = useRouter();
  const p = useColors();
  const { profile, user } = useL2();
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ view?: string }>();
  const data = useQuery(api.domains.learning_plan.today_interface.get, { learningProfileId });
  const checkIn = useQuery(api.domains.coaching.check_ins_interface.getToday, { learningProfileId });
  const zone = useZoneInvitation(learningProfileId);
  const [logging, setLogging] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => { if (params.view === 'activity') setLogging(true); }, [params.view]);

  const now = new Date();
  const slot = daySlot(now.getHours());
  const { colors: skyColors, ink } = daySky(slot, p.dark);
  const skyBar = ink === '#10304e' ? 'dark' : 'light';
  const tabs = useNavigation().getParent();
  const pageBar = p.dark ? 'light' : 'dark';
  useFocusEffect(useCallback(() => {
    tabs?.setOptions({ statusBarStyle: skyBar });
    return () => tabs?.setOptions({ statusBarStyle: pageBar });
  }, [tabs, skyBar, pageBar]));
  const language = profile ? LANGUAGES[profile.learningLanguage] : LANGUAGES.it;
  const firstName = user?.displayName && !user.displayName.includes('@') ? user.displayName.trim().split(/[\s._-]+/)[0] : null;
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const greeting = data && profile ? selectHomeGreeting({
    firstName, language: profile.learningLanguage, battery: data.learningPlan.languageBattery, todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity, localDateKey: data.localDate, localDay: now.getDay(), localHour: now.getHours(),
  }) : null;
  const phrase = greeting && profile ? resolveChatHomeGreeting(greeting.copyId, profile.learningLanguage, profile.proficiencyLevel ?? 1) : null;
  const line = checkIn === undefined ? undefined : checkIn?.text ?? (phrase ? fillGreetingPlaceholders(phrase.text, {
    lang: phrase.languageTag ? language.nativeLabel : language.label, name: firstName,
  }) : undefined);
  const speaking = useSpeaking(line);
  const expression = data ? selectHomeCompanionExpression({
    battery: data.learningPlan.languageBattery, todayActivity: data.todayActivity, daysSinceActivity: data.daysSinceActivity,
    termCount: data.termCount, completedPieces: data.completedPieces, unreadDelivered: data.unreadDelivered, localHour: now.getHours(),
  }) : 'happy';

  const reply = () => {
    haptic('light');
    if (checkIn) openComposer({ replyTo: { coachSessionId: checkIn.coachSessionId, text: checkIn.text } });
    else openComposer({});
  };

  const sceneHeight = top + SCENE;
  return <View style={[styles.fill, { backgroundColor: p.background }]}>
    <ScrollView style={styles.fill} contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 140 }}>
      <View style={{ height: sceneHeight }} accessibilityLabel={`${date}. ${slot} in the hills.`}>
        <View pointerEvents="none" style={[styles.skyAbove, { height, top: 1 - height, backgroundColor: skyColors[0] }]} />
        <DaySky slot={slot} dark={p.dark} width={width} sink={SCENE_SINK} />
        <View style={[styles.head, { marginTop: top + space.sm }]}>
          <Text style={[styles.date, { color: ink }]} accessibilityRole="header">{date}</Text>
          <View style={styles.headActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Chat history" hitSlop={4}
              onPress={() => { haptic('light'); setHistoryOpen(true); }}
              style={({ pressed }) => [styles.avatarRing, styles.history, { opacity: pressed ? .7 : 1 }]}>
              <History size={19} color="#ffffff" strokeWidth={2.2} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={4}
              onPress={() => { haptic('light'); router.push('/settings'); }}
              style={({ pressed }) => [styles.avatarRing, { opacity: pressed ? .7 : 1 }]}>
              <Avatar size={38} />
            </Pressable>
          </View>
        </View>
        <ScenePager width={width} pages={[
          <Pressable key="l2" accessibilityRole="button" accessibilityLabel={line ? `L2 says: ${line}. Reply` : 'Message L2'} onPress={reply}
            style={styles.say}>
            <L2Face size={52} expression={expression} doing={speaking ? 'speaking' : line ? undefined : 'thinking'} />
            {line && <Animated.View entering={enter.fade} style={[styles.bubble, { backgroundColor: p.card }]}>
              <View style={[styles.tail, { backgroundColor: p.card }]} />
              <Label style={styles.line} numberOfLines={4} accessibilityLanguage={checkIn ? profile?.learningLanguage : undefined}>
                {line}
              </Label>
              <View style={styles.acts}>
                <View style={[styles.reply, { backgroundColor: p.accent }]}>
                  <Label color={p.onAccent} style={styles.replyLabel}>Reply</Label>
                </View>
                {phrase?.languageTag && !checkIn && <Label variant="caption" numberOfLines={1} style={styles.fill}>
                  {fillGreetingPlaceholders(phrase.english, { lang: language.label, name: firstName })}
                </Label>}
              </View>
            </Animated.View>}
          </Pressable>,
          data ? <WeekCard key="week" overview={data.learningPlan} onOpen={() => { haptic('light'); router.push('/progress'); }} />
            : <View key="week" />,
        ]} />
      </View>
      <View style={[styles.panel, { backgroundColor: p.background }]}>
        <ZoneButton invitation={zone} battery={data?.learningPlan.languageBattery ?? null} />
        <CarryOn learningProfileId={learningProfileId} limit={1} />
        {data ? <TodayActivities learningProfileId={learningProfileId} overview={data.learningPlan} quietLead={zone !== null}
          onAddTime={() => setLogging(true)} />
          : <TodayPlaceholder />}
      </View>
    </ScrollView>
    <TabBarFade />
    <CoachHistory open={historyOpen} learningProfileId={learningProfileId} onClose={() => setHistoryOpen(false)}
      onOpen={coachSessionId => {
        setHistoryOpen(false);
        router.push({ pathname: '/chat', params: { coachSessionId, fromHome: '1' } });
      }} />
    <Sheet open={logging} title="Log time" dismissible={!saving}
      onClose={() => { if (!savingRef.current) setLogging(false); }}
      onClosed={params.view ? () => router.setParams({ view: undefined }) : undefined}>
      {data ? <ExposureForm learningProfileId={learningProfileId} summary={data.learningPlan.outsideL2}
        onSavingChange={next => { savingRef.current = next; setSaving(next); }} onSaved={() => setLogging(false)} />
        : <Label variant="muted">Loading…</Label>}
    </Sheet>
  </View>;
}

function ScenePager({ width, pages }: { width: number; pages: React.ReactNode[] }) {
  const colors = useColors();
  const [page, setPage] = useState(0);
  return <View style={styles.pager}>
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} decelerationRate="fast"
      onMomentumScrollEnd={event => {
        const next = Math.round(event.nativeEvent.contentOffset.x / width);
        if (next !== page) { setPage(next); haptic('selection'); }
      }}>
      {pages.map((child, index) => <View key={index} style={{ width, paddingHorizontal: space.lg }}>{child}</View>)}
    </ScrollView>
    <View style={[styles.dots, { backgroundColor: colors.card + 'd9' }]} accessibilityLabel={`Page ${page + 1} of ${pages.length}`}>
      {pages.map((_, index) => <View key={index} style={[styles.dot, {
        width: index === page ? 16 : 6, backgroundColor: colors.text, opacity: index === page ? 1 : .32,
      }]} />)}
    </View>
  </View>;
}

function WeekCard({ overview, onOpen }: {
  overview: NonNullable<ReturnType<typeof useQuery<typeof api.domains.learning_plan.today_interface.get>>>['learningPlan'];
  onOpen: () => void;
}) {
  const p = useColors();
  const week = overview.heatmap.slice(-7);
  const today = new Date().getDay();
  const days = week.map((level, index) => ({ level, letter: WEEKDAYS[(today - (week.length - 1 - index) + 70) % 7] }));
  const active = week.filter(level => level > 0).length;
  const level = overview.level;
  return <Pressable accessibilityRole="button" accessibilityLabel={`This week: ${active} active days. Open progress.`} onPress={onOpen}
    style={({ pressed }) => [styles.bubble, styles.week, { backgroundColor: p.card, opacity: pressed ? .85 : 1 }]}>
    <View style={styles.weekHead}>
      <Label variant="caption" style={styles.semibold}>This week</Label>
      <View style={styles.weekLink}><Label variant="caption" color={p.accent} style={styles.semibold}>Progress</Label>
        <ChevronRight size={14} color={p.accent} /></View>
    </View>
    <View style={styles.weekBody}>
      <View>
        <Text style={[styles.weekNumber, { color: p.text }]}>{active}<Text style={styles.weekUnit}> {active === 1 ? 'day' : 'days'}</Text></Text>
        <Label variant="caption">Battery {Math.round(overview.languageBattery)}%</Label>
      </View>
      <View style={styles.bars}>
        {days.map((day, index) => <View key={index} style={styles.barColumn}>
          <View style={[styles.bar, { height: day.level ? 8 + day.level * 9 : 5,
            backgroundColor: day.level ? (index === days.length - 1 ? p.text : p.accent) : p.border }]} />
          <Label variant="caption" style={styles.barLetter}>{day.letter}</Label>
        </View>)}
      </View>
    </View>
    <Label variant="caption" numberOfLines={1}>
      {levelName(level.score)}. {destinationById(overview.goal.destination).label} by {monthInWords(overview.goal.targetDate)}.
    </Label>
  </Pressable>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  skyAbove: { position: 'absolute', left: 0, right: 0 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 44 },
  date: { fontFamily: 'Inter-Bold', fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  avatarRing: { borderRadius: 22, borderWidth: 2, borderColor: '#ffffffbf' },
  history: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0b1d3333' },
  pager: { marginTop: space.md },
  say: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm + 2 },
  bubble: { flex: 1, borderRadius: 22, paddingHorizontal: space.lg, paddingTop: 14, paddingBottom: space.md,
    boxShadow: '0 10px 30px -14px #10304e73' },
  tail: { position: 'absolute', left: -5, top: 18, width: 14, height: 14, borderRadius: 3, transform: [{ rotate: '45deg' }] },
  line: { fontFamily: 'Inter-SemiBold', fontSize: 19, lineHeight: 25, letterSpacing: -0.35 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  reply: { minHeight: 34, paddingHorizontal: 16, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  replyLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: 6, marginTop: space.sm + 2, paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.pill },
  dot: { height: 6, borderRadius: 3 },
  panel: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.md,
    boxShadow: '0 -12px 28px -20px #10304e8c' },
  week: { flex: 0, gap: space.xs },
  weekHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weekLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  semibold: { fontFamily: 'Inter-SemiBold' },
  weekBody: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg },
  weekNumber: { fontFamily: 'Inter-Bold', fontSize: 34, lineHeight: 38, letterSpacing: -1.2 },
  weekUnit: { fontFamily: 'Inter-SemiBold', fontSize: 17, letterSpacing: -0.3 },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 62 },
  barColumn: { flex: 1, alignItems: 'center', gap: 4 },
  bar: { width: '100%', borderRadius: 6 },
  barLetter: { fontSize: 11, lineHeight: 13 },
});
