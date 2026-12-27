import { ChevronLeft } from 'lucide-react-native';
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor, useAnimatedStyle, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/components/ui';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import { haptic } from '@/platform/haptics';
import { easing } from '@/theme/motion';

const FIELDS = {
  sun: { light: '#FFCF4A', dark: '#5B2C83' },
  rose: { light: '#F9A9C6', dark: '#8C2F5B' },
  sky: { light: '#8CCBF3', dark: '#0F5486' },
  coral: { light: '#FF8C6E', dark: '#A23E24' },
  lilac: { light: '#BBA8F6', dark: '#4B3AA3' },
  peach: { light: '#FFB66B', dark: '#A2481A' },
  mint: { light: '#C4EBCF', dark: '#12634B' },
} as const;
export type Field = keyof typeof FIELDS;

const LEAVE = 170;
const ARRIVE = 340;
const COLUMN = 480;

export function useStageColors() {
  const { dark } = useColors();
  return dark
    ? { dark, ink: '#F6F5F0', quiet: '#F6F5F0B8', card: '#FFFFFF24', cardInk: '#F6F5F0', cardQuiet: '#F6F5F0B8', veil: '#FFFFFF24', button: '#F6F5F0', onButton: '#14181A', right: '#43B36B', wrong: '#FF9A85' }
    : { dark, ink: '#14181A', quiet: '#14181AB8', card: '#FFFFFF', cardInk: '#14181A', cardQuiet: '#5B6266', veil: '#FFFFFF80', button: '#14181A', onButton: '#FFFFFF', right: '#1D7A45', wrong: '#B3261E' };
}

type Stage = { go: (change: () => void) => void; paint: (field: Field) => void; presence: SharedValue<number> };
const StageContext = createContext<Stage | null>(null);

export function useStage() {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useStage requires SetupStage');
  return stage;
}

export function SetupStage({ children, first }: { children: ReactNode; first: Field }) {
  const { dark } = useColors();
  const tone = dark ? 'dark' : 'light';
  const from = useSharedValue<string>(FIELDS[first][tone]);
  const to = useSharedValue<string>(FIELDS[first][tone]);
  const mix = useSharedValue(1);
  const presence = useSharedValue(1);
  const moving = useRef(false);
  const pending = useRef<(() => void) | null>(null);

  const swap = useCallback(() => {
    pending.current?.();
    pending.current = null;
    moving.current = false;
    requestAnimationFrame(() => presence.set(withTiming(1, { duration: ARRIVE, easing: easing.out })));
  }, [presence]);
  const go = useCallback((change: () => void) => {
    if (moving.current) return;
    moving.current = true;
    pending.current = change;
    Keyboard.dismiss();
    presence.set(withTiming(0, { duration: LEAVE }, () => scheduleOnRN(swap)));
  }, [presence, swap]);
  const paint = useCallback((field: Field) => {
    const next = FIELDS[field][tone];
    if (to.get() === next) return;
    from.set(to.get());
    to.set(next);
    mix.set(0);
    mix.set(withTiming(1, { duration: LEAVE + ARRIVE }));
  }, [from, mix, to, tone]);

  const background = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(mix.get(), [0, 1], [from.get(), to.get()]) }));
  return <StageContext.Provider value={{ go, paint, presence }}>
    <Animated.View style={[styles.fill, background]}><SafeAreaProvider>{children}</SafeAreaProvider></Animated.View>
  </StageContext.Provider>;
}

export type Progress = { step: number; total: number; within?: number };

export function SetupPage({ field, title, note, progress, onBack, aside, action, quietAction, error, children }: {
  field: Field;
  title: string;
  note?: string;
  progress?: Progress;
  onBack?: () => void;
  aside?: { label: string; onPress: () => void };
  action?: { label: string; onPress: () => void; disabled?: boolean };
  quietAction?: boolean;
  error?: string;
  children: ReactNode;
}) {
  const { paint, presence } = useStage();
  const c = useStageColors();
  const insets = useSafeAreaInsets();
  useEffect(() => paint(field), [field, paint]);
  const arriving = useAnimatedStyle(() => ({ opacity: presence.get(), transform: [{ translateY: (1 - presence.get()) * 8 }] }));

  return <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={[styles.column, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
      <View style={styles.bar}>
        <View style={styles.barSide}>
          {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}
            onPress={() => { haptic('light'); onBack(); }}
            style={({ pressed }) => [styles.back, { backgroundColor: c.veil, opacity: pressed ? 0.6 : 1 }]}>
            <ChevronLeft size={22} strokeWidth={2.5} color={c.ink} />
          </Pressable>}
        </View>
        {progress && <Dashes {...progress} ink={c.ink} />}
        <View style={[styles.barSide, styles.barEnd]}>
          {aside && <Pressable accessibilityRole="button" hitSlop={12} onPress={() => { haptic('light'); aside.onPress(); }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
            <Text numberOfLines={1} style={[styles.aside, { color: c.ink }]}>{aside.label}</Text>
          </Pressable>}
        </View>
      </View>
      <Animated.View style={[styles.fill, arriving]}>
        <Text accessibilityRole="header" aria-level={1} style={[styles.title, { color: c.ink }]}>{title}</Text>
        {!!note && <Text style={[styles.note, { color: c.quiet }]}>{note}</Text>}
        <View style={styles.body}>{children}</View>
      </Animated.View>
      <View style={styles.footer}>
        {!!error && <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.wrong }]}>{error}</Text>}
        {action && <Pressable accessibilityRole="button" accessibilityLabel={action.label} accessibilityState={{ disabled: action.disabled }}
          disabled={action.disabled} onPress={() => { haptic('light'); action.onPress(); }}
          style={({ pressed }) => [styles.button, {
            backgroundColor: quietAction ? c.veil : c.button,
            opacity: action.disabled ? 0.35 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
          }]}>
          <Text style={[styles.buttonLabel, { color: quietAction ? c.ink : c.onButton }]}>{action.label}</Text>
        </Pressable>}
      </View>
    </View>
  </KeyboardAvoidingView>;
}

function Dashes({ step, total, within, ink }: Progress & { ink: string }) {
  return <View accessibilityRole="progressbar" accessibilityLabel="Setup" accessibilityValue={{ min: 1, max: total, now: step, text: `${step} of ${total}` }}
    style={styles.dashes}>
    {Array.from({ length: total }, (_, index) => <View key={index}
      style={[styles.dash, index === step - 1 && styles.dashNow, { backgroundColor: index < step - 1 ? ink : ink + '40' }]}>
      {index === step - 1 && <View style={[styles.dashFill, { backgroundColor: ink, width: `${Math.round((within ?? 1) * 100)}%` }]} />}
    </View>)}
  </View>;
}

export function Choices({ label, children, scroll }: { label: string; children: ReactNode; scroll?: boolean }) {
  const cards = <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.choices}>{children}</View>;
  return scroll ? <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollEnd} showsVerticalScrollIndicator={false}>{cards}</ScrollView> : cards;
}

export function ChoiceCard({ label, note, leading, selected, state, language, disabled, onPress }: {
  label: string; note?: string; leading?: string; selected: boolean; state?: 'right' | 'wrong'; language?: string;
  disabled?: boolean; onPress: () => void;
}) {
  const c = useStageColors();
  const verdict = state === 'right' ? c.right : state === 'wrong' ? c.wrong : undefined;
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }} disabled={disabled}
    onPress={() => { haptic('selection'); onPress(); }}
    style={({ pressed }) => [styles.card, {
      backgroundColor: c.card, borderColor: verdict ?? (selected ? c.ink : 'transparent'), transform: [{ scale: pressed ? 0.98 : 1 }],
    }]}>
    {!!leading && <Text style={styles.leading}>{leading}</Text>}
    <View style={styles.cardCopy}>
      <Text accessibilityLanguage={language} style={[styles.cardLabel, { color: verdict && !c.dark ? verdict : c.cardInk }]}>{label}</Text>
      {!!note && <Text style={[styles.cardNote, { color: c.cardQuiet }]}>{note}</Text>}
    </View>
  </Pressable>;
}

export function Chip({ label, emoji, selected, disabled, onPress }: {
  label: string; emoji?: string; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
  const c = useStageColors();
  return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: selected, disabled }} disabled={disabled}
    onPress={() => { haptic('selection'); onPress(); }}
    style={({ pressed }) => [styles.chip, {
      backgroundColor: selected ? c.button : c.card, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }],
    }]}>
    {!!emoji && <Text style={styles.chipEmoji}>{emoji}</Text>}
    <Text style={[styles.chipLabel, { color: selected ? c.onButton : c.cardInk }]}>{label}</Text>
  </Pressable>;
}

export function Chips({ label, children }: { label: string; children: ReactNode }) {
  const c = useStageColors();
  return <View style={styles.chipGroup}>
    <Text style={[styles.chipTitle, { color: c.ink }]}>{label}</Text>
    <View style={styles.chips}>{children}</View>
  </View>;
}

export function toggled<T>(selected: readonly T[], item: T) {
  return selected.includes(item) ? selected.filter(value => value !== item) : [...selected, item];
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  column: { flex: 1, width: '100%', maxWidth: COLUMN, maxHeight: 900, marginVertical: 'auto', alignSelf: 'center', paddingHorizontal: 20 },
  bar: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  barSide: { width: 92 },
  barEnd: { alignItems: 'flex-end' },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  aside: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 22 },
  dashes: { flexDirection: 'row', gap: 5 },
  dash: { width: 9, height: 5, borderRadius: 3, overflow: 'hidden' },
  dashNow: { width: 26 },
  dashFill: { height: 5, borderRadius: 3 },
  title: { marginTop: 18, fontFamily: 'Inter-Black', fontSize: 32, lineHeight: 36, letterSpacing: -1.2 },
  note: { marginTop: 8, fontFamily: 'Inter-Medium', fontSize: 16, lineHeight: 22 },
  body: { flex: 1, minHeight: 0, justifyContent: 'flex-end', marginTop: 12 },
  footer: { minHeight: 74, justifyContent: 'flex-end', paddingTop: 16, gap: 8 },
  button: { height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  buttonLabel: { fontFamily: 'Inter-Bold', fontSize: 17, lineHeight: 22 },
  error: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  choices: { gap: 10 },
  scroll: { flexGrow: 0 },
  scrollEnd: { paddingBottom: 2 },
  card: { minHeight: 66, borderRadius: 22, borderWidth: 3, paddingHorizontal: 17, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardCopy: { flex: 1, minWidth: 0, gap: 1 },
  cardLabel: { fontFamily: 'Inter-Bold', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  cardNote: { fontFamily: 'Inter-Regular', fontSize: 14, lineHeight: 19 },
  leading: { fontSize: 28, lineHeight: 34 },
  chipGroup: { gap: 10 },
  chipTitle: { fontFamily: 'Inter-Bold', fontSize: 16, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 7 },
  chipEmoji: { fontSize: 18, lineHeight: 24 },
  chipLabel: { fontFamily: 'Inter-SemiBold', fontSize: 15, lineHeight: 20 },
});
