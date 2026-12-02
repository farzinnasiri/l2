import { useMutation, useQuery } from 'convex/react';
import { BatteryLow, CloudRain, Meh, Smile, Zap } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { DAILY_MOOD_OPTIONS, dailyMoodQuestion, type DailyMood } from '@l2/domains/learner-state/mood';
import { localDateContext } from '@l2/platform/local-date';
import { createWideEvent } from '@l2/platform/observability/wide-events';
import { Sheet } from '@/components/sheet';
import { Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { localValue } from '@/platform/storage/local-value';
import { motionTiming } from '@/theme/motion';
import { useLearningDate } from '@/domains/learning-plan/use-learning-clock';
import { CoachFace } from './coach-face';

const RESOLVED_HOLD_MS = 180;

const moodTones = {
  very_low: { Icon: CloudRain, ink: '#5c5796', light: '#eaeaf4', border: '#b7b8d3', dark: '#191824', darkBorder: '#34304a' },
  low: { Icon: BatteryLow, ink: '#3c709d', light: '#e6eef6', border: '#aec2d6', dark: '#151d27', darkBorder: '#283e54' },
  okay: { Icon: Meh, ink: '#32766d', light: '#e4efed', border: '#aec4c1', dark: '#151e20', darkBorder: '#274443' },
  good: { Icon: Smile, ink: '#228345', light: '#e4f1e8', border: '#aacbb5', dark: '#14211b', darkBorder: '#264c35' },
  very_good: { Icon: Zap, ink: '#bc7200', light: '#f7eedf', border: '#d9bfa3', dark: '#271e16', darkBorder: '#59421f' },
} as const;

function moodEvent(profileId: string, action: string, value?: DailyMood) {
  const event = createWideEvent('daily_mood_check_in').set('learning_profile.id', profileId).set('daily_mood.action', action);
  if (value) event.set('daily_mood.value', value);
  return event;
}

const shownMoods = new Set<string>();

export function DailyMoodArrival({ profileId, createdAt, name, onBlockingChange }: {
  profileId: Id<'learningProfiles'>; createdAt: number; name?: string; onBlockingChange: (blocking: boolean) => void;
}) {
  const date = useLearningDate();
  return <DailyMoodCheckIn key={`${profileId}:${date.localDate}`} profileId={profileId} name={name}
    {...date} onBlockingChange={onBlockingChange} localHour={new Date().getHours()}
    enabled={localDateContext(new Date(createdAt)).localDate !== date.localDate} />;
}

function DailyMoodCheckIn({ profileId, localDate, timeZone, localHour, name, enabled, onBlockingChange }: {
  profileId: Id<'learningProfiles'>; localDate: string; timeZone: string; localHour: number; name?: string; enabled: boolean; onBlockingChange: (blocking: boolean) => void;
}) {
  const colors = useColors();
  const play = useInteractionSound();
  const compact = useWindowDimensions().width < 640;
  const reduceMotion = useReducedMotion();
  const localKey = `l2:daily-mood:dismissed:${profileId}:${localDate}`;
  const today = useQuery(api.domains.learner_state.mood_interface.getForToday,
    enabled ? { learningProfileId: profileId, localDate, timeZone } : 'skip');
  const respond = useMutation(api.domains.learner_state.mood_interface.respond);
  const [locallyDismissed] = useState(() => {
    try {
      return localValue.get(localKey) === 'true' || localValue.get(`l2:mood-dismissed:${profileId}`) === localDate;
    } catch { return false; }
  });
  const [alreadyShown] = useState(() => shownMoods.has(localKey));
  const [closed, setClosed] = useState(false);
  const [presented, setPresented] = useState(false);
  const [resolved, setResolved] = useState(false);
  const [pending, setPending] = useState<DailyMood | null>(null);
  const [hoveredMood, setHoveredMood] = useState<DailyMood | null>(null);
  const [focusedMood, setFocusedMood] = useState<DailyMood | null>(null);
  const clearPreviews = () => { setHoveredMood(null); setFocusedMood(null); };
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const open = enabled && presented && !resolved && (today === null || pending !== null);

  const blocking = enabled && !closed && !locallyDismissed && !alreadyShown
    && (presented || today === undefined || today === null);
  useEffect(() => onBlockingChange(blocking), [blocking, onBlockingChange]);

  useEffect(() => {
    if (!enabled || today !== null || locallyDismissed || alreadyShown) return;
    shownMoods.add(localKey);
    setPresented(true);
    moodEvent(profileId, 'opened').success().emit();
  }, [alreadyShown, enabled, localKey, locallyDismissed, profileId, today]);

  function dismiss() {
    if (!open || lock.current) return;
    lock.current = true;
    setResolved(true);
    clearPreviews();
    try { localValue.set(localKey, 'true'); } catch { /* Convex keeps the response. */ }
    moodEvent(profileId, 'dismissed').success().emit();
    void respond({ learningProfileId: profileId, localDate, timeZone, response: 'dismissed' }).catch(cause => {
      moodEvent(profileId, 'dismiss_persistence_failed').failure(
        cause instanceof Error ? cause : 'Could not save mood dismissal', 'daily-mood-dismiss-failed',
      ).emit();
    });
  }

  async function selectMood(value: DailyMood) {
    if (!open || lock.current) return;
    lock.current = true;
    setError(false);
    setPending(value);
    play('interaction.toggle');
    moodEvent(profileId, 'selected', value).success().emit();
    try {
      await respond({ learningProfileId: profileId, localDate, timeZone, response: value });
      await new Promise(resolve => setTimeout(resolve, RESOLVED_HOLD_MS));
      setResolved(true);
    } catch (cause) {
      setPending(null);
      clearPreviews();
      setError(true);
      play('notification.error');
      moodEvent(profileId, 'selection_failed', value).failure(
        cause instanceof Error ? cause : 'Could not save daily mood', 'daily-mood-save-failed',
      ).emit();
    } finally {
      lock.current = false;
    }
  }

  const question = dailyMoodQuestion({ learnerName: name, learningProfileId: profileId, localDate, localHour });
  const expression = DAILY_MOOD_OPTIONS.find(option => option.value === (pending ?? hoveredMood ?? focusedMood))?.expression ?? 'thinking';
  const animation = reduceMotion ? FadeIn : FadeInDown;
  const rows = compact ? [DAILY_MOOD_OPTIONS.slice(0, 3), DAILY_MOOD_OPTIONS.slice(3)] : [DAILY_MOOD_OPTIONS];

  return <Sheet open={open} title={question} variant="adaptive" closeLabel="Close Daily Mood check-in"
    onClose={dismiss} onClosed={() => setClosed(true)} dismissible={pending === null} soundVolume={0.72}
    headerStyle={[styles.header, !compact && styles.headerWide, { backgroundColor: colors.accentSurface }]}
    heading={
      <View style={[styles.heading, !compact && styles.headingWide]}>
        <CoachFace size={compact ? 80 : 96} expression={expression} animated={open && pending === null} />
        <Label variant="heading" style={[styles.question, !compact && styles.questionWide]}>{question}</Label>
      </View>
    }
    bodyStyle={[styles.body, !compact && styles.bodyWide]}>
    <View accessibilityRole="group" accessibilityLabel="How are you feeling today?" style={styles.tiles}>
      {rows.map((row, rowIndex) => <View key={row[0].value} style={styles.row}>
        {row.map(({ value, label, accessibleLabel, color }, index) => {
          const tone = moodTones[value];
          const selected = pending === value;
          const focused = focusedMood === value;
          const hovered = hoveredMood === value;
          const web = Platform.OS === 'web';
          // React Native Web passes CSS custom properties through its color normalizer.
          const ink = web ? `var(--l2-mood-ink, ${color})` : tone.ink;
          const tileFill = web
            ? `var(--l2-mood-fill, color-mix(in oklch, ${color} 12%, ${colors.background}))`
            : colors.dark ? tone.dark : tone.light;
          const tileBorder = web
            ? `var(--l2-mood-border, color-mix(in oklch, ${color} 28%, ${colors.border}))`
            : colors.dark ? tone.darkBorder : tone.border;
          return <Animated.View key={value} style={styles.tile}
            entering={animation.duration(motionTiming('ui').duration).easing(motionTiming('ui').easing)
              .delay(reduceMotion ? 0 : 35 * (rowIndex * 3 + index))}>
            <Pressable accessibilityRole="button" accessibilityLabel={accessibleLabel} aria-pressed={selected}
              accessibilityState={{ disabled: pending !== null }} disabled={pending !== null}
              onPress={() => void selectMood(value)} onHoverIn={() => setHoveredMood(value)} onHoverOut={() => setHoveredMood(null)}
              onFocus={() => setFocusedMood(value)} onBlur={() => setFocusedMood(null)}
              style={({ pressed }) => [styles.option, !compact && styles.optionWide, {
                backgroundColor: tileFill,
                borderColor: pressed || hovered || focused || selected ? ink : tileBorder,
                opacity: pending && !selected ? 0.55 : 1,
                boxShadow: selected || focused ? `0 0 0 2px ${colors.background}, 0 0 0 4px ${ink}` : undefined,
              }]}>
              <View style={[styles.icon, { backgroundColor: colors.background }]}>
                <tone.Icon size={20} strokeWidth={2} color={ink} />
              </View>
              <Label style={[styles.optionLabel, !compact && styles.optionLabelWide]}>{label}</Label>
            </Pressable>
          </Animated.View>;
        })}
      </View>)}
    </View>
    {error && <View accessibilityLiveRegion="polite">
      <Label variant="caption" color={colors.danger}>I couldn’t save that. Try once more.</Label>
    </View>}
  </Sheet>;
}

const styles = StyleSheet.create({
  header: { paddingLeft: 20, paddingRight: 8, paddingTop: 6 },
  headerWide: { paddingLeft: 28 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 15, paddingBottom: 14 },
  headingWide: { paddingTop: 16, paddingBottom: 22, gap: 20 },
  question: { flex: 1, fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 25, letterSpacing: -0.5 },
  questionWide: { fontSize: 24, lineHeight: 30 },
  body: { paddingTop: 16, gap: 12 },
  bodyWide: { paddingHorizontal: 24, paddingTop: 20 },
  tiles: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  tile: { flexBasis: 0, flexGrow: 1, minWidth: 0 },
  option: { flex: 1, minHeight: 96, paddingHorizontal: 5, paddingVertical: 11, justifyContent: 'center', alignItems: 'center',
    gap: 8, borderWidth: 1, borderRadius: 12 },
  optionWide: { minHeight: 112 },
  icon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', boxShadow: '0 1px 2px #1118270c' },
  optionLabel: { fontFamily: 'Inter-SemiBold', textAlign: 'center', fontSize: 12, lineHeight: 16 },
  optionLabelWide: { fontSize: 14, lineHeight: 20 },
});
