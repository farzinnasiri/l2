import { useQuery } from 'convex/react';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, History } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { Sheet } from '@/components/sheet';
import { Label, Waiting, useColors } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { SceneReturn } from '@/domains/coaching/scene-return';
import { CoachHistory } from '@/domains/coaching/coach-history';
import { selectHomeCompanionExpression, selectHomeGreeting } from '@/domains/coaching/chat-home-model';
import { fillGreetingPlaceholders, resolveChatHomeGreeting } from '@/domains/coaching/chat-home-greeting-copy';
import { haptic } from '@/platform/haptics';
import { Avatar } from '@/shell/account-menu';
import { openComposer } from '@/shell/quick-composer';
import { useL2 } from '@/shell/l2-provider';
import { radius, space } from '@/theme/tokens';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import { ExposureForm } from './exposure-form';
import { TodayActivities } from './today-activities';

type Slot = 'morning' | 'daytime' | 'evening' | 'night';

const LANDSCAPES: Record<Slot, number> = {
  morning: require('../../../assets/images/today-morning.png'),
  daytime: require('../../../assets/images/today-daytime.png'),
  evening: require('../../../assets/images/today-evening.png'),
  night: require('../../../assets/images/today-night.png'),
};

/** Sky behind the painted landscape, top to horizon. The landscapes have transparent skies. */
const SKIES: Record<Slot, { light: string[]; dark: string[]; ink: 'dark' | 'light' }> = {
  morning: { light: ['#8fc3ec', '#b9dbf3', '#e4eef4', '#f6eedf'], dark: ['#0e2140', '#1a3560', '#34497a', '#5b5f86'], ink: 'dark' },
  daytime: { light: ['#6fb0e6', '#a9d3f3', '#d8ebf7', '#eef4f3'], dark: ['#0b1d38', '#14325a', '#244b74', '#3f5f80'], ink: 'dark' },
  evening: { light: ['#5d4a8c', '#a8679a', '#e59c7c', '#f6d3a8'], dark: ['#1d1838', '#3b2a55', '#6b3f5e', '#8a5a5e'], ink: 'light' },
  night: { light: ['#050b1c', '#0c1a3d', '#1d2f63', '#2f3f78'], dark: ['#050b1c', '#0c1a3d', '#1d2f63', '#2f3f78'], ink: 'light' },
};

function slotFor(hour: number): Slot {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'daytime' : hour >= 17 && hour < 21 ? 'evening' : 'night';
}

const SCENE = 312;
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
  const [logging, setLogging] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  useEffect(() => { if (params.view === 'activity') setLogging(true); }, [params.view]);

  const now = new Date();
  const slot = slotFor(now.getHours());
  const sky = SKIES[slot];
  const skyColors = p.dark ? sky.dark : sky.light;
  const ink = sky.ink === 'dark' && !p.dark ? '#10304e' : '#f4f6ff';
  const language = profile ? LANGUAGES[profile.learningLanguage] : LANGUAGES.it;
  const firstName = user?.displayName && !user.displayName.includes('@') ? user.displayName.trim().split(/[\s._-]+/)[0] : null;
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

  const greeting = data && profile ? selectHomeGreeting({
    firstName, language: profile.learningLanguage, battery: data.learningPlan.languageBattery, todayActivity: data.todayActivity,
    daysSinceActivity: data.daysSinceActivity, localDateKey: data.localDate, localDay: now.getDay(), localHour: now.getHours(),
  }) : null;
  const phrase = greeting && profile ? resolveChatHomeGreeting(greeting.copyId, profile.learningLanguage, profile.proficiencyLevel ?? 1) : null;
  const line = checkIn?.text ?? (phrase ? fillGreetingPlaceholders(phrase.text, {
    lang: phrase.languageTag ? language.nativeLabel : language.label, name: firstName,
  }) : undefined);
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
  const landscapeWidth = Math.max(width * 1.9, 720);
  return <View style={[styles.fill, { backgroundColor: p.background }]}>
    <ScrollView style={styles.fill} contentInsetAdjustmentBehavior="never" showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 140 }}>
      <View style={{ height: sceneHeight }} accessibilityLabel={`${date}. ${slot} in the hills.`}>
        {/* Pulling down past the top shows more sky, not the page background. */}
        <View pointerEvents="none" style={[styles.skyAbove, { height, top: 1 - height, backgroundColor: skyColors[0] }]} />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              {skyColors.map((color, index, all) =>
                <Stop key={color + index} offset={index / (all.length - 1)} stopColor={color} />)}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sky)" />
        </Svg>
        <Image source={LANDSCAPES[slot]} accessible={false} alt="" contentFit="contain"
          style={{ position: 'absolute', width: landscapeWidth, height: landscapeWidth / 3, left: -(landscapeWidth - width) * 0.93,
            bottom: -6, opacity: p.dark && slot !== 'night' ? 0.82 : 1 }} />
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
          <Pressable key="l2" accessibilityRole="button" accessibilityLabel={`L2 says: ${line ?? ''}. Reply`} onPress={reply}
            style={styles.say}>
            <CoachFace size={52} expression={expression} />
            <View style={[styles.bubble, { backgroundColor: p.card }]}>
              <View style={[styles.tail, { backgroundColor: p.card }]} />
              <Label style={styles.line} numberOfLines={4} accessibilityLanguage={checkIn ? profile?.learningLanguage : undefined}>
                {line ?? ' '}
              </Label>
              <View style={styles.acts}>
                <View style={[styles.reply, { backgroundColor: p.accent }]}>
                  <Label color={p.onAccent} style={styles.replyLabel}>Reply</Label>
                </View>
                {phrase?.languageTag && !checkIn && <Label variant="caption" numberOfLines={1} style={styles.fill}>
                  {fillGreetingPlaceholders(phrase.english, { lang: language.label, name: firstName })}
                </Label>}
              </View>
            </View>
          </Pressable>,
          data ? <WeekCard key="week" overview={data.learningPlan} onOpen={() => { haptic('light'); router.push('/progress'); }} />
            : <View key="week" />,
        ]} dotColor={ink} />
      </View>
      <View style={[styles.panel, { backgroundColor: p.background }]}>
        <SceneReturn learningProfileId={learningProfileId} onOpen={coachSessionId => router.push({ pathname: '/chat', params: { coachSessionId, fromHome: '1' } })} />
        {data ? <TodayActivities learningProfileId={learningProfileId} overview={data.learningPlan}
          onAddTime={() => setLogging(true)} />
          : <Label variant="muted">Loading today…</Label>}
      </View>
    </ScrollView>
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

function ScenePager({ width, pages, dotColor }: { width: number; pages: React.ReactNode[]; dotColor: string }) {
  const [page, setPage] = useState(0);
  return <View style={styles.pager}>
    <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} decelerationRate="fast"
      onMomentumScrollEnd={event => {
        const next = Math.round(event.nativeEvent.contentOffset.x / width);
        if (next !== page) { setPage(next); haptic('selection'); }
      }}>
      {pages.map((child, index) => <View key={index} style={{ width, paddingHorizontal: space.lg }}>{child}</View>)}
    </ScrollView>
    <View style={styles.dots} accessibilityLabel={`Page ${page + 1} of ${pages.length}`}>
      {pages.map((_, index) => <View key={index} style={[styles.dot, {
        width: index === page ? 18 : 7, backgroundColor: dotColor, opacity: index === page ? 1 : .32,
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
    {!level.isMaxLevel && <Label variant="caption" numberOfLines={1}>
      {proficiencyBand(level.currentLevel)}, {level.readiness}% of the way to {proficiencyBand(level.nextLevel)}
    </Label>}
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
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, marginTop: space.md },
  dot: { height: 7, borderRadius: 4 },
  panel: { marginTop: -28, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: space.lg, paddingTop: 20,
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
