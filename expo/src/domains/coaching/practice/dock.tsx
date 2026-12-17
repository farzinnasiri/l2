import { Clock3, Flag, House, SlidersHorizontal, type LucideIcon } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { Segmented } from '@/components/segmented';
import { Button, Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { DEFAULT_PRACTICE_PREFERENCES, type PracticeHintDepth, type PracticePreferences } from '@shared/coaching/practice';
import { CoachFace } from '../coach-face';
import { useStructuredOperation } from '../structured-session-state';

/** Something to look back at while writing: Scene's photo, Roleplay's brief, Learn with L2's pattern. */
export type PracticeReference = { label: string; icon: LucideIcon; open: boolean; onPress: () => void; accessibilityLabel?: string };

/** Which "How L2 helps" settings a mode offers. Feedback only matters where L2 corrects as it goes. */
export type PracticeOptionRow = 'hint' | 'feedback' | 'translation';

/**
 * The row above the composer in every practice: How L2 helps, L2's hint and one thing to look back at.
 * Check sits at the end of the same row (see ProductionAssistance), so help always lives in one place.
 */
export function PracticeDock({ preferences, rows, onSave, preview, disabled, hintOpen, onHint, reference, finishLabel, onFinish, onHome, onHistory, onOptions, onReturn, extraAction }: {
  preferences?: PracticePreferences;
  rows: PracticeOptionRow[];
  onSave: (preferences: PracticePreferences) => Promise<unknown>;
  /** What the first hint looks like at each depth, for the preview in How L2 helps. */
  preview: (hint: PracticeHintDepth) => string;
  disabled: boolean;
  hintOpen: boolean;
  onHint: () => void;
  reference?: PracticeReference;
  finishLabel: string;
  onFinish?: () => void;
  onHome: () => void;
  onHistory?: () => void;
  /** Closes other help and says whether the writer had focus, so closing the sheet can return there. */
  onOptions: () => boolean;
  onReturn: () => void;
  /** A mode action that belongs with Leave and Finish, such as Start over. */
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
    setEditing(current => ({ ...current, ...change }));
  }

  function done(action: () => void) {
    refocus.current = false;
    afterClose.current = action;
    setOpen(false);
  }

  return <View style={styles.actions}>
    <Pressable ref={trigger} accessibilityRole="button" accessibilityLabel="How L2 helps and session options"
      accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={show} style={styles.icon}>
      <SlidersHorizontal size={19} color={colors.muted} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={hintOpen ? 'Close help' : 'Get a hint'}
      accessibilityState={{ expanded: hintOpen, disabled }} disabled={disabled} onPress={onHint}
      style={({ pressed }) => [styles.hint, { opacity: pressed || disabled ? 0.55 : 1 }]}>
      <CoachFace size={24} animated={false} />
      <Label color={colors.accent} numberOfLines={1} style={styles.label}>{hintOpen ? 'Close help' : narrow ? 'Hint' : 'Get a hint'}</Label>
    </Pressable>
    {reference && Reference && <Pressable accessibilityRole="button" accessibilityLabel={reference.accessibilityLabel ?? reference.label}
      accessibilityState={{ expanded: reference.open, disabled }} disabled={disabled}
      onPress={reference.onPress} style={({ pressed }) => [styles.action, { opacity: pressed || disabled ? 0.55 : 1 }]}>
      <Reference size={18} color={colors.accent} />
      {!narrow && <Label color={colors.accent} style={styles.label}>{reference.label}</Label>}
    </Pressable>}
    <Sheet open={open} title="How L2 helps" variant="adaptive" anchor={anchor} anchorWidth={390} maxWidth={440}
      onClose={() => setOpen(false)} onClosed={() => {
        const next = afterClose.current;
        afterClose.current = null;
        if (next) next();
        else if (refocus.current) onReturn();
        else trigger.current?.focus();
      }}
      dismissible={!operation.busy} footer={<View style={styles.footer}>
        <Button label="Cancel" variant="ghost" disabled={operation.busy} onPress={() => setOpen(false)} />
        <Button label={operation.busy ? 'Saving…' : 'Apply to this practice'} style={styles.fill} disabled={operation.busy}
          onPress={() => void operation.run(async () => {
            await onSave(editing);
            setOpen(false);
          }, 'Couldn’t save your preferences. Try again.')} />
      </View>}>
      <View style={styles.settings}>
        {rows.includes('hint') && <>
          <View style={[styles.preview, { backgroundColor: colors.mutedSurface }]}>
            <View style={styles.line}><CoachFace size={22} animated={false} /><Label variant="caption">First hint · Preview</Label></View>
            <Label accessibilityLiveRegion="polite">{preview(editing.hint)}</Label>
          </View>
          <Label style={styles.strong}>When I ask for help</Label>
          <Segmented label="First hint" value={editing.hint} onChange={hint => adjust({ hint })}
            options={[{ value: 'clue', label: 'A clue' }, { value: 'start', label: 'A start' }, { value: 'example', label: 'Example' }]} />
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
        {operation.error && <Label color={colors.danger}>{operation.error}</Label>}
        <View style={[styles.line, styles.wrap]}>
          <Button icon={House} label="Leave" variant="ghost" disabled={operation.busy} onPress={() => done(onHome)} />
          {onHistory && <Button icon={Clock3} label="History" variant="ghost" disabled={operation.busy} onPress={() => done(onHistory)} />}
          {extraAction && <Button icon={extraAction.icon} label={extraAction.label} variant="ghost"
            disabled={operation.busy || extraAction.disabled} onPress={() => done(extraAction.onPress)} />}
          {onFinish && <Button icon={Flag} label={finishLabel} variant="secondary" disabled={operation.busy}
            onPress={() => done(onFinish)} />}
        </View>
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
  icon: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, gap: 5, paddingHorizontal: 8 },
  label: { fontFamily: 'Inter-SemiBold', fontSize: 14, flexShrink: 1 },
  preview: { padding: 14, borderRadius: 16, gap: 6 },
  settings: { gap: 12 },
  footer: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
