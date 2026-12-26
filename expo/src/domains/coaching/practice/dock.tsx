import { Clock3, Flag, House, SlidersHorizontal, type LucideIcon } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { Segmented } from '@/components/segmented';
import { Button, Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { DEFAULT_PRACTICE_PREFERENCES, type PracticeHintDepth, type PracticePreferences } from '@shared/coaching/practice';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { useStructuredOperation } from '../structured-session-state';

export type PracticeReference = { label: string; icon: LucideIcon; open: boolean; onPress: () => void; accessibilityLabel?: string };

export type PracticeOptionRow = 'hint' | 'feedback' | 'translation';

export function PracticeDock({ preferences, rows, onSave, preview, disabled, hintOpen, onHint, reference, finishLabel, onFinish, onHome, onHistory, onOptions, onReturn, extraAction }: {
  preferences?: PracticePreferences;
  rows: PracticeOptionRow[];
  onSave: (preferences: PracticePreferences) => Promise<unknown>;
  preview: (hint: PracticeHintDepth) => string;
  disabled: boolean;
  hintOpen: boolean;
  onHint: () => void;
  reference?: PracticeReference;
  finishLabel: string;
  onFinish?: () => void;
  onHome: () => void;
  onHistory?: () => void;
  onOptions: () => boolean;
  onReturn: () => void;
  extraAction?: { label: string; icon: LucideIcon; disabled?: boolean; onPress: () => void };
}) {
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 360 || fontScale > 1.15;
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PracticePreferences>(DEFAULT_PRACTICE_PREFERENCES);
  const operation = useStructuredOperation();
  const web = Platform.OS === 'web';
  const [saveFailed, setSaveFailed] = useState(false);
  const refocus = useRef(false);
  const afterClose = useRef<(() => void) | null>(null);
  const Reference = reference?.icon;

  function show() {
    refocus.current = onOptions();
    Keyboard.dismiss();
    operation.clearError();
    setEditing(preferences ?? DEFAULT_PRACTICE_PREFERENCES);
    haptic('light');
    if (Platform.OS === 'web' && width >= 640 && trigger.current) {
      trigger.current.measureInWindow((x, y, w, height) => {
        setAnchor({ x, y, width: w, height, align: 'start', placement: 'above' });
        setOpen(true);
      });
    } else {
      setAnchor(undefined);
      setOpen(true);
    }
  }

  function adjust(change: Partial<PracticePreferences>) {
    haptic('selection');
    const next = { ...editing, ...change };
    setEditing(next);
    if (!web) void onSave(next).then(() => setSaveFailed(false), () => setSaveFailed(true));
  }

  function done(action: () => void) {
    refocus.current = false;
    afterClose.current = action;
    setOpen(false);
  }

  const options = <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel="How L2 helps and session options"
    accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={show} style={[styles.icon, !web && styles.iconEnd]}>
    <SlidersHorizontal size={web ? 19 : 21} color={colors.muted} />
  </Pressable>;
  return <View style={[styles.actions, !web && styles.actionsPhone]}>
    {web && options}
    <Pressable accessibilityRole="button" accessibilityLabel={hintOpen ? 'Close help' : 'Get a hint'}
      accessibilityState={{ expanded: hintOpen, disabled }} disabled={disabled} onPress={onHint}
      style={({ pressed }) => [web ? styles.hint : [styles.pill, styles.facePill, { backgroundColor: colors.accentSoft }], { opacity: pressed || disabled ? 0.55 : 1 }]}>
      <L2Face size={web ? 24 : 36} expression={hintOpen ? 'excited' : 'happy'} />
      <Label color={colors.accent} numberOfLines={1} style={styles.label}>{hintOpen ? 'Close help' : narrow ? 'Hint' : 'Get a hint'}</Label>
    </Pressable>
    {reference && Reference && <Pressable accessibilityRole="button" accessibilityLabel={reference.accessibilityLabel ?? reference.label}
      accessibilityState={{ expanded: reference.open, disabled }} disabled={disabled}
      onPress={reference.onPress} style={({ pressed }) => [web ? styles.action : [styles.pill, { backgroundColor: colors.mutedSurface }], { opacity: pressed || disabled ? 0.55 : 1 }]}>
      <Reference size={18} color={web ? colors.accent : colors.text} />
      {!narrow && <Label color={web ? colors.accent : colors.text} style={styles.label}>{reference.label}</Label>}
    </Pressable>}
    {!web && options}
    <Sheet open={open} title="How L2 helps" variant="adaptive" anchor={anchor} anchorWidth={390} maxWidth={440}
      onClose={() => setOpen(false)} onClosed={() => {
        const next = afterClose.current;
        afterClose.current = null;
        if (next) next();
        else if (refocus.current) onReturn();
        else trigger.current?.focus();
      }}
      dismissible={!operation.busy} footer={web && <View style={styles.footer}>
        <Button label="Cancel" variant="ghost" disabled={operation.busy} onPress={() => setOpen(false)} />
        <Button label={operation.busy ? 'Saving…' : 'Apply to this practice'} style={styles.fill} disabled={operation.busy}
          onPress={() => void operation.run(async () => {
            await onSave(editing);
            setOpen(false);
          }, 'Couldn’t save your preferences. Try again.')} />
      </View>}>
      <View style={styles.settings}>
        {rows.includes('hint') && <>
          {web && <View style={[styles.preview, { backgroundColor: colors.mutedSurface }]}>
            <View style={styles.line}><Label variant="caption">First hint · Preview</Label></View>
            <Label accessibilityLiveRegion="polite">{preview(editing.hint)}</Label>
          </View>}
          <Label style={styles.strong}>When I ask for help</Label>
          <Segmented label="First hint" value={editing.hint} onChange={hint => adjust({ hint })}
            options={[{ value: 'clue', label: 'A clue' }, { value: 'start', label: 'A start' }, { value: 'example', label: 'Example' }]} />
          {!web && <Label variant="caption" accessibilityLiveRegion="polite">{preview(editing.hint)}</Label>}
        </>}
        {rows.includes('feedback') && <>
          <Label style={styles.strong}>Feedback after sending</Label>
          <Segmented label="Feedback after sending" value={editing.feedback} onChange={feedback => adjust({ feedback })}
            options={[{ value: 'ask', label: 'If I ask' }, { value: 'each', label: 'Each reply' }, { value: 'review', label: 'At review' }]} />
          <Label variant="caption">Check still looks over your draft while you write.</Label>
        </>}
        {rows.includes('translation') && <>
          <Label style={styles.strong}>English translation</Label>
          <Segmented label="English translation" value={editing.alwaysTranslate ? 'always' : 'request'}
            onChange={value => adjust({ alwaysTranslate: value === 'always' })}
            options={[{ value: 'request', label: 'On request' }, { value: 'always', label: 'Always' }]} />
        </>}
        {(operation.error || saveFailed) && <Label color={colors.danger}>{operation.error ?? 'Couldn’t save your preferences. Try again.'}</Label>}
        {!web ? <View style={styles.sessionActions}>
          {onHistory && <Button icon={Clock3} label="Your history" variant="secondary" onPress={() => done(onHistory)} />}
          {extraAction && <Button icon={extraAction.icon} label={extraAction.label} variant="secondary" disabled={extraAction.disabled}
            onPress={() => done(extraAction.onPress)} />}
        </View> : <View style={[styles.line, styles.wrap]}>
          <Button icon={House} label="Leave" variant="ghost" disabled={operation.busy} onPress={() => done(onHome)} />
          {onHistory && <Button icon={Clock3} label="History" variant="ghost" disabled={operation.busy} onPress={() => done(onHistory)} />}
          {extraAction && <Button icon={extraAction.icon} label={extraAction.label} variant="ghost"
            disabled={operation.busy || extraAction.disabled} onPress={() => done(extraAction.onPress)} />}
          {onFinish && <Button icon={Flag} label={finishLabel} variant="secondary" disabled={operation.busy}
            onPress={() => done(onFinish)} />}
        </View>}
      </View>
    </Sheet>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { flexWrap: 'wrap' },
  strong: { fontFamily: 'Inter-SemiBold' },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fill: { flex: 1 },
  actions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flex: 1, paddingLeft: 3 },
  actionsPhone: { gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 22, flexShrink: 1 },
  facePill: { paddingLeft: 4 },
  iconEnd: { marginLeft: 'auto' },
  sessionActions: { gap: 8, paddingTop: 12 },
  icon: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, gap: 5, paddingHorizontal: 8 },
  label: { fontFamily: 'Inter-SemiBold', fontSize: 14, flexShrink: 1 },
  preview: { padding: 14, borderRadius: 16, gap: 6 },
  settings: { gap: 12 },
  footer: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
