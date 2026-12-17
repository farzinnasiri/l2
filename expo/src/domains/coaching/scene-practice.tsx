import { useMutation } from 'convex/react';
import { useIsFocused } from 'expo-router';
import { ChevronLeft, Clock3, Flag, House, Image, SlidersHorizontal } from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Keyboard, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Doc, Id } from '@backend/_generated/dataModel';
import { api } from '@backend/_generated/api';
import { Sheet, type SheetAnchor } from '@/components/sheet';
import { Segmented } from '@/components/segmented';
import { Button, CircleButton, Label, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { CoachFace } from './coach-face';
import { useStructuredOperation } from './structured-session-state';

type Scene = Doc<'sceneDescriptionSessions'>;
type Preferences = NonNullable<Scene['practicePreferences']>;
const defaults: Preferences = { hint: 'clue', feedback: 'each', alwaysTranslate: false };

export function useOpenedScene(id: Id<'sceneDescriptionSessions'>, awaitingOpen: boolean) {
  const focused = useIsFocused();
  const markOpened = useMutation(api.domains.scene_description.interface.markOpened);
  useEffect(() => {
    if (!awaitingOpen || !focused) return;
    let opening = false;
    function open() {
      if (AppState.currentState !== 'active' || opening) return;
      opening = true;
      void markOpened({ id }).catch(() => { opening = false; });
    }
    open();
    const listener = AppState.addEventListener('change', open);
    return () => listener.remove();
  }, [awaitingOpen, focused, id, markOpened]);
}

type HeaderFinish = { label: string; disabled: boolean; busy?: boolean; emphasized?: boolean; onPress: () => void };

/** During a scene the right side always holds Finish, so the title never moves; history lives in How L2 helps. */
export function SceneHeader({ title, detail, onHome, onHistory, lens, finish }: {
  title: string; detail: string; onHome: () => void; onHistory?: () => void; lens?: ReactNode; finish?: HeaderFinish;
}) {
  const colors = useColors();
  const ink = finish?.emphasized ? colors.accent : colors.text;
  return <View style={styles.header}>
    <CircleButton label="Back to Today" icon={ChevronLeft} onPress={onHome} />
    <View style={styles.heading} accessible accessibilityRole="header" accessibilityLabel={`${title}. ${detail}`}>
      <Label numberOfLines={1} style={styles.strong}>{title}</Label>
      <Label variant="caption" numberOfLines={1}>{detail}</Label>
    </View>
    {lens}
    {finish ? <Pressable accessibilityRole="button" accessibilityLabel={finish.label}
      accessibilityState={{ disabled: finish.disabled, busy: finish.busy }} disabled={finish.disabled} onPress={finish.onPress}
      style={({ pressed }) => [styles.finish, {
        backgroundColor: finish.emphasized ? colors.accentSoft : 'transparent',
        opacity: finish.disabled && !finish.busy ? 0.45 : pressed ? 0.7 : 1,
      }]}>
      {finish.busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Flag size={16} color={ink} />}
      <Label color={ink} style={styles.actionLabel}>Finish</Label>
    </Pressable> : onHistory && <CircleButton label="Session history" icon={Clock3} onPress={onHistory} />}
  </View>;
}

export function SceneActions({ scene, disabled, hintOpen, onHint, onPhoto, photoOpen, onFinish, onHome, onHistory, onOptions, onReturn }: {
  scene: Scene; disabled: boolean; hintOpen: boolean; onHint: () => void; onPhoto: () => void; photoOpen: boolean;
  onFinish?: () => void; onHome: () => void; onHistory?: () => void; onOptions: () => boolean; onReturn: () => void;
}) {
  const colors = useColors();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 360 || fontScale > 1.15;
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  const [anchor, setAnchor] = useState<SheetAnchor>();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Preferences>(defaults);
  const writePreferences = useMutation(api.domains.scene_description.practice_interface.updatePreferences);
  const operation = useStructuredOperation();
  const refocus = useRef(false);
  const afterClose = useRef<(() => void) | null>(null);
  const sample = scene.lesson?.structures[0];
  const preview = editing.hint === 'clue' ? 'Pick one detail in the picture.'
    : editing.hint === 'start' ? (sample ? `${sample.frame.text}…` : 'I’ll start the sentence for you.')
      : sample?.examples[0]?.text ?? 'I’ll show a whole sentence you can adapt.';

  function show() {
    refocus.current = onOptions();
    Keyboard.dismiss();
    operation.clearError();
    setEditing(scene.practicePreferences ?? defaults);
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

  function adjust(change: Partial<Preferences>) {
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
      <Label color={colors.accent} numberOfLines={1} style={styles.actionLabel}>{hintOpen ? 'Close help' : narrow ? 'Hint' : 'Get a hint'}</Label>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Explore photo" accessibilityState={{ expanded: photoOpen, disabled }} disabled={disabled}
      onPress={onPhoto} style={({ pressed }) => [styles.action, { opacity: pressed || disabled ? 0.55 : 1 }]}>
      <Image size={18} color={colors.accent} />
      {!narrow && <Label color={colors.accent} style={styles.actionLabel}>Photo</Label>}
    </Pressable>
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
            await writePreferences({ id: scene._id, preferences: editing });
            setOpen(false);
          }, 'Couldn’t save your preferences. Try again.')} />
      </View>}>
      <View style={styles.settings}>
        <View style={[styles.preview, { backgroundColor: colors.mutedSurface }]}>
          <View style={styles.line}><CoachFace size={22} animated={false} /><Label variant="caption">First hint · Preview</Label></View>
          <Label accessibilityLiveRegion="polite">{preview}</Label>
        </View>
        <Label style={styles.strong}>When I ask for help</Label>
        <Segmented label="First hint" value={editing.hint} onChange={hint => adjust({ hint })}
          options={[{ value: 'clue', label: 'A clue' }, { value: 'start', label: 'A start' }, { value: 'example', label: 'Example' }]} />
        <Label style={styles.strong}>Feedback after sending</Label>
        <Segmented label="Feedback after sending" value={editing.feedback} onChange={feedback => adjust({ feedback })}
          options={[{ value: 'ask', label: 'If I ask' }, { value: 'each', label: 'Each reply' }, { value: 'review', label: 'At review' }]} />
        <Label variant="caption">Check still looks over your draft while you write.</Label>
        <Label style={styles.strong}>English translation</Label>
        <Segmented label="English translation" value={editing.alwaysTranslate ? 'always' : 'request'}
          onChange={value => adjust({ alwaysTranslate: value === 'always' })}
          options={[{ value: 'request', label: 'On request' }, { value: 'always', label: 'Always' }]} />
        {operation.error && <Label color={colors.danger}>{operation.error}</Label>}
        <View style={[styles.line, styles.wrap]}>
          <Button icon={House} label="Leave" variant="ghost" disabled={operation.busy} onPress={() => done(onHome)} />
          {onHistory && <Button icon={Clock3} label="History" variant="ghost" disabled={operation.busy} onPress={() => done(onHistory)} />}
          {onFinish && <Button icon={Flag} label="Finish scene" variant="secondary" disabled={operation.busy}
            onPress={() => done(onFinish)} />}
        </View>
      </View>
    </Sheet>
  </View>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8, minHeight: 56 },
  heading: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  finish: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12, borderRadius: 22 },
  wrap: { flexWrap: 'wrap' },
  strong: { fontFamily: 'Inter-SemiBold' },
  line: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fill: { flex: 1 },
  actions: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, flex: 1, paddingLeft: 3 },
  icon: { width: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 44, gap: 5, paddingHorizontal: 8 },
  actionLabel: { fontFamily: 'Inter-SemiBold', fontSize: 14, flexShrink: 1 },
  preview: { padding: 14, borderRadius: 16, gap: 6 },
  settings: { gap: 12 },
  footer: { flexDirection: 'row', gap: 10, alignItems: 'center' },
});
