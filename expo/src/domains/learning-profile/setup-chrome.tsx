import { ArrowRight, ChevronLeft, Pencil, Save, X } from 'lucide-react-native';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from '@/platform/keyboard/keyboard';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { IconButton, Label, useColors } from '@/components/ui';
import { uiLayout } from '@/theme/layout';
import { motionTiming } from '@/theme/motion';

export function useSetupTransition(step: string) {
  const direction = useSharedValue(1);
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();
  const change = useRef<(() => void) | null>(null);
  const entering = useRef(false);
  const [moving, setMoving] = useState(false);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.abs(progress.get()),
    transform: [{ translateX: reducedMotion ? 0 : direction.get() * progress.get() * (progress.get() < 0 ? 16 : 24) }],
  }));

  function enter() {
    const next = change.current;
    change.current = null;
    if (!next) return;
    entering.current = true;
    progress.set(1);
    next();
  }

  useLayoutEffect(() => {
    if (!entering.current) return;
    entering.current = false;
    progress.set(withTiming(0, { ...motionTiming('ui'), duration: reducedMotion ? 120 : 200, reduceMotion: ReduceMotion.Never },
      finished => { if (finished) scheduleOnRN(setMoving, false); }));
  }, [step, progress, reducedMotion]);

  useLayoutEffect(() => {
    progress.set(0);
    return () => { change.current = null; cancelAnimation(progress); };
  }, [progress]);

  function move(nextDirection: 1 | -1, next: () => void) {
    if (moving || change.current || entering.current) return;
    Keyboard.dismiss();
    change.current = next;
    direction.set(nextDirection);
    setMoving(true);
    progress.set(withTiming(-1, { ...motionTiming('press'), reduceMotion: ReduceMotion.Never }, finished => {
      if (finished) scheduleOnRN(enter);
    }));
  }

  return { move, moving, style };
}

export function SetupChrome({ children, page, title, subtitle, kicker, progress, onCancel, onBack, primary, onPrimary,
  disabled, busy, editing, error, animatedStyle }: {
  children: ReactNode;
  page: string;
  title: string;
  subtitle?: string;
  kicker?: string;
  progress?: { step: number; total: number };
  onCancel?: () => void;
  onBack?: () => void;
  primary: string;
  onPrimary: () => void;
  disabled?: boolean;
  busy?: boolean;
  editing?: string;
  error?: string;
  animatedStyle?: ReturnType<typeof useSetupTransition>['style'];
}) {
  const p = useColors();
  const progressValue = progress ? Math.round(progress.step / progress.total * 100) : 0;
  return <KeyboardAvoidingView style={[styles.fill, { backgroundColor: p.background }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {!!(onCancel || editing || progress) && <View style={[styles.bar, { borderBottomColor: p.border }]}>
      <View style={styles.barInner}>
        {onCancel && !progress && <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
          style={styles.action} onPress={onCancel}>
          <X color={p.muted} size={16} /><Label variant="caption">Cancel</Label>
        </Pressable>}
        {!!editing && <Label style={styles.editorTitle} variant="caption">{editing}</Label>}
        {progress && <View style={styles.progress} accessibilityRole="progressbar"
          accessibilityLabel="Learning Profile setup" accessibilityValue={{ min: 0, max: progress.total, now: progress.step, text: `Step ${progress.step} of ${progress.total}` }}>
          <View style={[styles.track, { backgroundColor: p.mutedSurface }]}>
            <View style={[styles.fillTrack, { width: `${progressValue}%`, backgroundColor: p.accent }]} />
          </View>
          <Label variant="caption" style={styles.stepText}>Step {progress.step} of {progress.total}</Label>
        </View>}
        {onCancel && progress && <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
          style={styles.action} onPress={onCancel}>
          <X color={p.muted} size={16} /><Label variant="caption">Cancel setup</Label>
        </Pressable>}
        {!!editing && <Pressable accessibilityRole="button" disabled={disabled || busy} accessibilityState={{ disabled: disabled || busy }}
          style={[styles.action, styles.editSave, { backgroundColor: p.accent, opacity: disabled || busy ? 0.45 : 1 }]}
          onPress={onPrimary}>
          <Save size={16} color={p.onAccent} /><Label variant="caption" color={p.onAccent}>{primary}</Label>
        </Pressable>}
      </View>
    </View>}

    <Animated.View style={[styles.fill, animatedStyle]} pointerEvents={busy ? 'none' : 'auto'}>
      <ScrollView key={page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        style={styles.fill} contentContainerStyle={styles.content}>
        <View style={styles.titleGroup}>
          {!!kicker && <Label variant="muted" style={[styles.center, styles.kicker]}>{kicker}</Label>}
          <Label variant="title" accessibilityLiveRegion="polite" style={styles.center}>{title}</Label>
          {!!subtitle && <Label variant="muted" style={styles.center}>{subtitle}</Label>}
        </View>
        {children}
      </ScrollView>
    </Animated.View>

    <View style={[styles.footer, { borderTopColor: p.border }]}>
      {error ? <Label color={p.danger} variant="caption" accessibilityLiveRegion="assertive" style={styles.error}>{error}</Label> : null}
      {(!editing || onBack) && <View style={styles.barInner}>
        {onBack ? <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }} style={styles.action} onPress={onBack}>
          <ChevronLeft size={20} color={p.muted} /><Label>Back</Label>
        </Pressable> : <View />}
        {!editing && <Pressable accessibilityRole="button" disabled={busy || disabled}
          accessibilityState={{ disabled: busy || disabled, busy }} onPress={onPrimary}
          style={({ pressed }) => [styles.primary, { backgroundColor: p.accent, opacity: busy || disabled ? .45 : pressed ? .8 : 1 }]}>
          <Label color={p.onAccent} style={styles.primaryLabel}>{primary}</Label><ArrowRight size={20} color={p.onAccent} />
        </Pressable>}
      </View>}
    </View>
  </KeyboardAvoidingView>;
}

export function SummaryRow({ label, value, onEdit }: { label: string; value: string; onEdit?: () => void }) {
  const p = useColors();
  return <View style={[styles.summaryRow, { borderBottomColor: p.border }]}>
    <View style={styles.rowCopy}>
      <Label variant="caption">{label}</Label>
      <Label style={styles.value}>{value || '—'}</Label>
    </View>
    {onEdit && <IconButton icon={Pencil} label={`Edit ${label.toLowerCase()}`} onPress={onEdit} size={16} />}
  </View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1, minHeight: 0 },
  bar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 9, paddingHorizontal: uiLayout.mobileGutter },
  barInner: { alignSelf: 'center', width: '100%', maxWidth: uiLayout.collectionWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  editorTitle: { flex: 1, textAlign: 'center', fontFamily: 'Inter-SemiBold' },
  editSave: { borderRadius: 12, paddingHorizontal: 12 },
  progress: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepText: { fontFamily: 'Inter-SemiBold', fontVariant: ['tabular-nums'] },
  track: { flex: 1, minWidth: 0, height: 6, borderRadius: 3, overflow: 'hidden' },
  fillTrack: { height: '100%', borderRadius: 3 },
  content: { width: '100%', maxWidth: uiLayout.collectionWidth, alignSelf: 'center', padding: uiLayout.mobileGutter, paddingTop: 28, paddingBottom: 32, gap: 12 },
  titleGroup: { gap: 8, marginBottom: 12 },
  center: { textAlign: 'center' },
  kicker: { fontSize: 20, lineHeight: 28 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: uiLayout.mobileGutter, paddingVertical: 10, gap: 8 },
  primary: { minWidth: 116, maxWidth: '72%', minHeight: 48, paddingHorizontal: 22, borderRadius: 24,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryLabel: { fontFamily: 'Inter-SemiBold' },
  error: { textAlign: 'center' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  value: { fontFamily: 'Inter-SemiBold', fontSize: 14, lineHeight: 20 },
});
