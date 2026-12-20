import { useNavigation, useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useId, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { Id } from '@backend/_generated/dataModel';
import { DaySky, daySky, daySlot, type DaySlot } from '@/components/day-sky';
import { Button, Label, useColors, Waiting } from '@/components/ui';
import { CoachFace } from '@/domains/coaching/coach-face';
import { PracticeHeader } from '@/domains/coaching/practice/header';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { haptic } from '@/platform/haptics';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { useL2 } from '@/shell/l2-provider';
import { enter, exit } from '@/theme/motion';
import { space, useLayoutClass } from '@/theme/tokens';
import type { LanguageCode } from '@shared/learning-profile/languages';
import { ZONE_REPLY_PATIENCE_MS } from '@shared/zone/model';
import { useZoneSession, type ZoneSession } from './use-zone-session';
import { ZoneTray } from './zone-answers';
import { ZoneEnding } from './zone-ending';
import { ZoneStats } from './zone-stats';
import { ZoneThread } from './zone-thread';

const web = Platform.OS === 'web';
const HEADER = 56;
const FACE = 92;
const FACE_ROOM = 132;
const EDGE = 22;

export function ZoneScreen() {
  const { profile, learningProfileId } = useL2();
  if (!profile || !learningProfileId) return <Waiting label="One second…" />;
  return <Zone key={learningProfileId} learningProfileId={learningProfileId} language={profile.learningLanguage} />;
}

function Zone({ learningProfileId, language }: { learningProfileId: Id<'learningProfiles'>; language: LanguageCode }) {
  const router = useRouter();
  const colors = useColors();
  const navigation = useNavigation();
  const { top } = useSafeAreaInsets();
  const { wide } = useLayoutClass();
  const session = useZoneSession(learningProfileId);
  const [leaving, setLeaving] = useState(false);
  const [stats, setStats] = useState(false);
  const [slot] = useState(() => daySlot(new Date().getHours()));
  const sky = daySky(slot, colors.dark);
  useEffect(() => { navigation.setOptions({ statusBarStyle: sky.bar }); }, [navigation, sky.bar]);
  const { view } = session;
  const home = () => { if (router.canGoBack()) router.back(); else router.replace('/home'); };
  const leave = () => {
    haptic('light');
    session.finish();
    if (view?.answered) setLeaving(true);
    else home();
  };
  useZoneKeys({ session, onLeave: leave });

  if (view && (leaving || (view.status === 'ended' && !session.sent))) {
    return <Animated.View entering={enter.fade} style={styles.fill}>
      <ZoneEnding view={view} learningProfileId={learningProfileId} language={language} onLeave={() => { haptic('soft'); home(); }}
        onMore={() => { haptic('light'); session.reopen(); setLeaving(false); }} />
    </Animated.View>;
  }

  const inset = web ? 0 : top;
  const skyHeight = inset + (web ? 0 : HEADER) + FACE_ROOM;
  const battery = view?.battery ? `Language Battery ${view.battery.now}%` : 'A few easy minutes';
  const gained = view?.battery ? view.battery.now - view.battery.before : 0;
  const header = <PracticeHeader title="In the Zone" detail={battery} gain={gained > 0 ? `+${gained}%` : undefined} onHome={home}
    onOpen={view ? () => { haptic('light'); setStats(true); } : undefined} openLabel="See this session" ink={web ? undefined : sky.ink}
    finish={{ label: 'Finish', disabled: false, onPress: leave }} />;
  return <View style={[styles.fill, { backgroundColor: colors.background }]}>
    {web && header}
    <View style={styles.fill}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined} automaticOffset>
        <View style={[styles.fill, wide && styles.wide]}>
          {view ? <Conversation session={session} language={language} top={skyHeight} />
            : <View style={[styles.fill, styles.middle]}>
              {session.failed && <>
                <Label>That didn’t open.</Label>
                <View style={styles.row}>
                  <Button label="Try again" onPress={() => void session.open()} />
                  <Button label="Go back" variant="ghost" onPress={home} />
                </View>
              </>}
            </View>}
        </View>
      </KeyboardAvoidingView>
      <Sky face={session.face} slot={slot} height={skyHeight} />
      {!web && <View style={[styles.header, { paddingTop: inset }]}>{header}</View>}
    </View>
    {view && <ZoneStats view={view} language={language} open={stats} onClose={() => setStats(false)} />}
  </View>;
}

function Sky({ face, slot, height }: { face: ZoneSession['face']; slot: DaySlot; height: number }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const fade = useId().replace(/[^a-z0-9]/gi, '');
  const page = colors.background;
  return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none"
    style={[styles.sky, { height }]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    <View style={[styles.picture, { height }]}>
      {width > 0 && <DaySky slot={slot} dark={colors.dark} width={width} sink={18} />}
    </View>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={`${fade}into`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={page} stopOpacity={0} />
          <Stop offset="0.5" stopColor={page} stopOpacity={0.35} />
          <Stop offset="1" stopColor={page} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y={height * 0.6} width="100%" height={height * 0.4} fill={`url(#${fade}into)`} />
    </Svg>
    <View style={[styles.faceBox, { top: height - FACE_ROOM + (FACE_ROOM - FACE) / 2 - 6 }]}>
      <Animated.View key={face} entering={enter.fade} exiting={exit.fade} style={StyleSheet.absoluteFill}>
        <CoachFace size={FACE} expression={face} />
      </Animated.View>
    </View>
  </View>;
}

function Conversation({ session, language, top }: { session: ZoneSession; language: LanguageCode; top: number }) {
  const colors = useColors();
  const edge = useId().replace(/[^a-z0-9]/gi, '');
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const play = useInteractionSound();
  const { rows, tray, view } = session;
  const [opened] = useState(rows.length);
  const toEnd = () => scroller.current?.scrollToEnd({ animated: rows.length > opened });

  const leveled = rows.findLast(row => row.levelUp)?.key;
  const celebrate = useEffectEvent(() => { haptic('success'); play('hero.milestone'); });
  useEffect(() => { if (leveled) celebrate(); }, [leveled]);

  const line = rows.findLast(row => row.from === 'l2' && !row.typing);
  useEffect(() => { if (!web && line?.text) AccessibilityInfo.announceForAccessibility(`L2: ${line.text}`); }, [line?.key, line?.text]);
  const [firstLine] = useState(line?.key);
  useEffect(() => { if (line?.key && line.key !== firstLine) haptic('soft'); }, [line?.key, firstLine]);

  const waiting = Boolean(view?.waiting);
  const moveOn = useEffectEvent(() => session.moveOn());
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(moveOn, ZONE_REPLY_PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  function answered(outcome: ReturnType<ZoneSession['pick']>, tapped: boolean) {
    if (outcome === 'right' && tapped) { haptic('light'); play('interaction.confirm'); }
    else if (outcome === 'right' || outcome === 'close') { haptic('success'); play('interaction.confirm'); }
    else if (outcome === 'miss') { haptic('warning'); play('interaction.subtle'); }
    else if (outcome) haptic('selection');
  }

  return <>
    <View style={[styles.fill, { marginTop: top }]}>
      <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        onContentSizeChange={toEnd}
        onLayout={() => requestAnimationFrame(toEnd)}>
        <ZoneThread rows={rows} language={language} />
      </ScrollView>
      <Svg width="100%" height={EDGE} style={styles.edge} pointerEvents="none">
        <Defs>
          <LinearGradient id={edge} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={EDGE} fill={`url(#${edge})`} />
      </Svg>
    </View>
    <View onLayout={() => requestAnimationFrame(toEnd)}>
      <ZoneTray session={session} turn={tray} language={language} onAnswered={answered} />
    </View>
  </>;
}

function useZoneKeys({ session, onLeave }: { session: ZoneSession; onLeave: () => void }) {
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
    if (event.key === 'Escape') { onLeave(); return; }
    const writing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    const { choosing, reply } = session;
    if (writing || !choosing) return;
    const index = Number(event.key) - 1;
    if (reply && choosing.say === 'fill' && reply.choices[index]) session.fill(reply.choices[index]);
    else if (!reply && choosing.replies[index]) session.pick(choosing.replies[index]);
  });
  useEffect(() => {
    if (!web) return;
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { alignItems: 'center', justifyContent: 'center', gap: space.lg },
  row: { flexDirection: 'row', gap: space.sm },
  wide: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingBottom: space.xl },
  sky: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  picture: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  faceBox: { position: 'absolute', width: FACE, height: FACE },
  thread: { flexGrow: 1, justifyContent: 'flex-end', gap: space.sm, paddingHorizontal: space.lg, paddingTop: EDGE, paddingBottom: space.md },
  edge: { position: 'absolute', top: 0, left: 0, right: 0 },
});
