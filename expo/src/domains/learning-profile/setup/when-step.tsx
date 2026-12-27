import { ChevronsLeftRight } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { Path, Svg } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { LANGUAGES, type LanguageCode } from '@shared/learning-profile/languages';
import {
  PASSIVE_SOURCES, addMonths, destinationById, goalMinutesPerDay, goalMonthRange, minutesInWords, monthInWords,
  type DestinationId, type PassiveSourceId,
} from '@shared/learning-profile/goal';
import { localDateContext } from '@/platform/local-date';
import { haptic } from '@/platform/haptics';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { spring } from '@/theme/motion';
import { Chip, Chips, SetupPage, toggled, useStageColors, type Progress } from './stage';

const COMFORTABLE_MINUTES = 45;
const THUMB = 34;
const FACE = 58;
const START_X = 40;
const FLAG_ROOM = 34;
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function suggestedMonths(input: { startScore: number; destination: DestinationId; language: LanguageCode }) {
  const { soonest, latest } = goalMonthRange(input);
  let months = soonest;
  while (months < latest && goalMinutesPerDay({ ...input, months }) > COMFORTABLE_MINUTES) months += 1;
  return months;
}

export function WhenStep({ language, startScore, destination, months, passive, onMonths, onPassive, progress, onBack, onDone, doneLabel, busy, error }: {
  language: LanguageCode; startScore: number; destination: DestinationId; months: number; passive: PassiveSourceId[];
  onMonths: (value: number) => void; onPassive: (value: PassiveSourceId[]) => void;
  progress?: Progress; onBack: () => void; onDone: () => void; doneLabel: string; busy?: boolean; error?: string;
}) {
  const c = useStageColors();
  const input = { startScore, destination, language };
  const { soonest, latest } = goalMonthRange(input);
  const minutes = goalMinutesPerDay({ ...input, months });
  const date = monthInWords(addMonths(localDateContext().localDate, months));
  return <SetupPage field="peach" title="When do you want to be there?" progress={progress} onBack={onBack} error={error}
    action={{ label: doneLabel, onPress: onDone, disabled: busy }}>
    <Climb value={months} soonest={soonest} latest={latest} onChange={onMonths} text={`${date}, ${minutesInWords(minutes)} a day`} />
    <View style={styles.numbers}>
      <View style={styles.number}>
        <Text style={[styles.big, { color: c.ink }]}>{date}</Text>
        <Text style={[styles.small, { color: c.quiet }]}>{destinationById(destination).label}</Text>
      </View>
      <View style={[styles.number, styles.numberEnd]}>
        <Text style={[styles.big, { color: c.ink }]}>{minutesInWords(minutes)}</Text>
        <Text style={[styles.small, { color: c.quiet }]}>a day with me</Text>
      </View>
    </View>
    <Chips label={`Where else will you meet ${LANGUAGES[language].label}?`}>
      {PASSIVE_SOURCES.map(option => <Chip key={option.id} label={option.label} selected={passive.includes(option.id)}
        onPress={() => onPassive(toggled(passive, option.id))} />)}
    </Chips>
  </SetupPage>;
}

function Climb({ value, soonest, latest, onChange, text }: {
  value: number; soonest: number; latest: number; onChange: (value: number) => void; text: string;
}) {
  const c = useStageColors();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const steps = Math.max(1, latest - soonest);
  const share = (value - soonest) / steps;
  const at = useSharedValue(share);
  const dragged = useSharedValue(value);
  const run = Math.max(1, size.width - START_X - FACE - FLAG_ROOM);
  const base = size.height - 6;
  const top = 58;

  function choose(next: number) {
    const months = Math.min(latest, Math.max(soonest, next));
    if (months === value) return;
    haptic('selection');
    onChange(months);
  }
  function nudge(by: number) {
    const next = Math.min(latest, Math.max(soonest, value + by));
    choose(next);
    at.set(withSpring((next - soonest) / steps, spring.settle));
  }

  const flagX = useDerivedValue(() => START_X + FACE + at.get() * run);
  const hill = useAnimatedProps(() => {
    const x = flagX.get();
    const bend = (x - START_X) / 2;
    return { d: `M -20 ${base} L ${START_X} ${base} C ${START_X + bend} ${base} ${x - bend} ${top} ${x} ${top} L ${size.width + 20} ${top} L ${size.width + 20} ${size.height + 20} L -20 ${size.height + 20} Z` };
  });
  const flag = useAnimatedStyle(() => ({ transform: [{ translateX: flagX.get() - 2 }] }));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: flagX.get() - THUMB / 2 }] }));
  const pan = Gesture.Pan().minDistance(0).hitSlop({ vertical: 12 })
    .onBegin(event => { at.set(withSpring(Math.min(1, Math.max(0, (event.x - START_X - FACE) / run)), spring.snap)); })
    .onUpdate(event => {
      const next = Math.min(1, Math.max(0, (event.x - START_X - FACE) / run));
      at.set(next);
      const months = Math.round(soonest + next * steps);
      if (months !== dragged.get()) {
        dragged.set(months);
        scheduleOnRN(choose, months);
      }
    })
    .onFinalize(event => {
      const months = Math.round(soonest + Math.min(1, Math.max(0, (event.x - START_X - FACE) / run)) * steps);
      dragged.set(months);
      at.set(withSpring((months - soonest) / steps, spring.settle));
      scheduleOnRN(choose, months);
    });

  return <GestureDetector gesture={pan}>
    <View style={styles.climb} accessible accessibilityRole="adjustable" accessibilityLabel="When you want to be there"
      accessibilityValue={{ min: soonest, max: latest, now: value, text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
      {...Platform.OS === 'web' && { tabIndex: 0 as const, onKeyDown: (event: { nativeEvent: { key: string } }) => {
        const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.nativeEvent.key];
        if (by) nudge(by);
      } }}>
      <View style={styles.scene} onLayout={event => setSize(event.nativeEvent.layout)}>
        {size.width > 0 && <>
          <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
            <AnimatedPath animatedProps={hill} fill={c.dark ? '#FFFFFF1F' : '#FFFFFFB3'} />
          </Svg>
          <Animated.View style={[styles.flag, { top: top - 46 }, flag]}>
            <View style={[styles.pole, { backgroundColor: c.ink }]} />
            <View style={[styles.cloth, { borderLeftColor: c.right }]} />
          </Animated.View>
          <View style={{ position: 'absolute', left: START_X - FACE / 2, top: base - FACE - 2 }}>
            <L2Face expression={share < 0.12 ? 'wideEyed' : 'happy'} size={FACE} gaze={{ x: 0.7, y: share < 0.4 ? -0.7 : -0.3 }} />
          </View>
        </>}
      </View>
      <View style={styles.slider}>
        <View style={[styles.rail, { backgroundColor: c.veil }]} />
        {size.width > 0 && <Animated.View style={[styles.thumb, { backgroundColor: c.button }, thumb]}>
          <ChevronsLeftRight size={18} strokeWidth={2.5} color={c.onButton} />
        </Animated.View>}
      </View>
    </View>
  </GestureDetector>;
}

const styles = StyleSheet.create({
  climb: { flex: 1, minHeight: 190, maxHeight: 380, justifyContent: 'flex-end', cursor: 'pointer' },
  scene: { flex: 1, marginHorizontal: -20, overflow: 'hidden' },
  flag: { position: 'absolute', left: 0, width: 40, height: 46, flexDirection: 'row' },
  pole: { width: 4, height: 46, borderRadius: 2 },
  cloth: { width: 0, height: 0, borderTopWidth: 11, borderBottomWidth: 11, borderLeftWidth: 26, borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  slider: { height: 46, justifyContent: 'center', marginHorizontal: -20 },
  rail: { height: 6, borderRadius: 3, marginLeft: START_X + FACE - THUMB / 2, marginRight: FLAG_ROOM - THUMB / 2 },
  thumb: { position: 'absolute', left: 0, width: THUMB, height: THUMB, borderRadius: THUMB / 2, alignItems: 'center', justifyContent: 'center' },
  numbers: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 4, marginBottom: 22 },
  number: { flexShrink: 1 },
  numberEnd: { alignItems: 'flex-end' },
  big: { fontFamily: 'Inter-Black', fontSize: 25, lineHeight: 31, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  small: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 19 },
});
