import { Check, ChevronRight, Dices, PencilLine, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { ActionMenu } from '@/components/action-menu';
import { Sheet } from '@/components/sheet';
import { Button, Label, PressableScale, useColors } from '@/components/ui';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import { haptic } from '@/platform/haptics';
import { easing } from '@/theme/motion';
import { control, radius, space, type as typography } from '@/theme/tokens';
import { SetupHeading, SetupStage, StructuredError, StructuredInput } from '../structured-ui';

/**
 * How every practice starts: L2 suggests one thing, the learner adjusts a few settings and confirms.
 * Describe a scene, Roleplay, Learn with L2 and Reading Lab all open on this screen; each supplies its own
 * suggestion, settings and choices, and none of them has a step-by-step wizard.
 */
export function PracticeProposal({ stage, art, title, description, loading, focus, settings, error, primary, surprise, choose, children }: {
  stage: string;
  /** A picture of what will happen: Scene's illustration or the mode's mark. */
  art?: ReactNode;
  title: string;
  description?: string;
  /** Shown instead of the suggestion while L2 is finding one. */
  loading?: string;
  /** Something carried in from elsewhere, such as a point to practise, which the learner can remove. */
  focus?: { label: string; onRemove?: () => void };
  /** `ProposalSetting` rows. */
  settings: ReactNode;
  error?: string | null;
  primary: { label: string; disabled?: boolean; onPress: () => void };
  /** Hidden when the practice was prescribed and can't change. */
  surprise?: { disabled?: boolean; onPress: () => void };
  choose?: { disabled?: boolean; onPress: () => void };
  /** The mode's chooser sheet. */
  children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const colors = useColors();
  const actions = <View style={layout.actions}>
    <Button label={primary.label} sound="interaction.confirm" disabled={primary.disabled} style={layout.primary}
      onPress={() => { haptic('light'); primary.onPress(); }} />
    {(surprise || choose) && <View style={layout.choices}>
      {surprise && <Button label="Surprise again" variant="ghost" style={layout.tool} disabled={surprise.disabled} icon={Dices}
        onPress={() => { haptic('selection'); surprise.onPress(); }} />}
      {choose && <Button label="I’ll choose" variant="ghost" style={layout.tool} disabled={choose.disabled} icon={PencilLine} onPress={choose.onPress} />}
    </View>}
  </View>;
  return <SetupStage stage={stage} actions={width < 640 ? actions : undefined}>
    {loading ? <View style={layout.loading}>
      <ActivityIndicator color={colors.accent} />
      <Label variant="muted">{loading}</Label>
    </View> : <View style={layout.brief}>
      {!!art && <View aria-hidden style={[layout.art, height < 720 && layout.artCompact]}>{art}</View>}
      <SetupHeading>{title}</SetupHeading>
      {!!description && <Label variant="muted" style={layout.description} accessibilityLiveRegion="polite">{description}</Label>}
    </View>}
    {!!focus && <View style={layout.row}>
      <Label style={layout.grow}>To practise · {focus.label}</Label>
      {focus.onRemove && <Button label="Remove" variant="ghost" onPress={focus.onRemove} />}
    </View>}
    <View style={[layout.settings, { borderBottomColor: colors.border }]}>{settings}</View>
    <StructuredError message={error ?? null} />
    {width >= 640 && actions}
    {children}
  </SetupStage>;
}

/** Difficulty in the same words in every practice. */
export function difficultyChoices(level: number | null | undefined) {
  return [
    { id: 'simple', label: 'More support' },
    { id: 'adaptive', label: level == null ? 'At my level' : `At my level · ${proficiencyBand(level)}` },
    { id: 'challenge', label: 'A bigger stretch' },
  ] as const;
}

/** The mark above a suggestion for modes without a picture of their own. */
export function ProposalArt({ icon: Icon }: { icon: LucideIcon }) {
  const colors = useColors();
  const { height } = useWindowDimensions();
  const size = height < 720 ? 84 : 112;
  return <View style={[layout.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSoft }]}>
    <Icon size={size * 0.42} color={colors.accent} strokeWidth={1.6} />
  </View>;
}

/** One adjustable setting of a suggestion; tapping it opens a menu of options. */
export function ProposalSetting<T extends string>({ icon: Icon, label, options, value, disabled, fixed, onChange }: {
  icon: LucideIcon; label: string; options: readonly { id: T; label: string; disabled?: boolean }[]; value: T;
  disabled?: boolean; fixed?: boolean; onChange: (id: T) => void;
}) {
  const colors = useColors();
  const current = options.find(option => option.id === value)?.label;
  const row = <View style={[layout.setting, { borderTopColor: colors.border }]}>
    <Icon color={colors.muted} size={19} />
    <Label style={layout.name}>{label}</Label>
    <Label color={colors.muted} numberOfLines={1} style={layout.value}>{current}</Label>
    {!fixed && <ChevronRight color={colors.muted} size={16} />}
  </View>;
  return fixed ? row : <ActionMenu title={label} label={`${label}, ${current}`} disabled={disabled} fill
    items={options.map(item => ({ id: item.id, title: item.label, checked: item.id === value, disabled: item.disabled }))}
    onSelect={id => {
      const match = options.find(option => option.id === id);
      if (match && match.id !== value) {
        haptic('selection');
        onChange(match.id);
      }
    }}>{row}</ActionMenu>;
}

export type ProposalChoice = { id: string; label: string; detail?: string; selected?: boolean; disabled?: boolean; onPress: () => void };

/** I’ll choose: write your own idea, or pick from the mode's lists. */
export function ProposalChooser({ open, title, inputLabel, placeholder, initial, useLabel = 'Use this idea', groups, onUse, onClose, children }: {
  open: boolean;
  title: string;
  inputLabel?: string;
  placeholder?: string;
  initial?: string;
  useLabel?: string;
  groups: { heading?: string; choices: ProposalChoice[] }[];
  /** Omit to hide the free-text idea. */
  onUse?: (text: string) => void;
  onClose: () => void;
  /** Extra controls above the lists, such as the news region. */
  children?: ReactNode;
}) {
  const colors = useColors();
  const [input, setInput] = useState(initial ?? '');
  const [shown, setShown] = useState(open);
  if (open !== shown) {
    setShown(open);
    if (open) setInput(initial ?? '');
  }
  return <Sheet open={open} title={title} variant="adaptive" maxWidth={500} onClose={onClose}
    footer={onUse && <Button label={useLabel} disabled={!input.trim()} onPress={() => onUse(input.trim())} />}>
    <View style={layout.actions}>
      {onUse && <StructuredInput accessibilityLabel={inputLabel ?? 'Your idea'} placeholder={placeholder} value={input} multiline
        maxLength={500} style={layout.input} onChangeText={setInput} />}
      {children}
      {groups.map((group, index) => <View key={group.heading ?? index}>
        {!!group.heading && <Label variant="caption" style={layout.heading}>{group.heading}</Label>}
        {group.choices.map(choice => <PressableScale key={choice.id} accessibilityRole="button" disabled={choice.disabled}
          accessibilityState={{ selected: !!choice.selected, disabled: !!choice.disabled }}
          onPress={() => { haptic('selection'); choice.onPress(); }}
          contentStyle={[layout.setting, { borderTopColor: colors.border, opacity: choice.disabled ? 0.45 : 1 }]}>
          <View style={layout.grow}>
            <Label>{choice.label}</Label>
            {!!choice.detail && <Label variant="caption" numberOfLines={2}>{choice.detail}</Label>}
          </View>
          {choice.selected && <Check size={18} color={colors.accent} />}
        </PressableScale>)}
      </View>)}
    </View>
  </Sheet>;
}

/**
 * While L2 prepares what the learner confirmed: the same suggestion, its real stages, and a way to leave.
 * A failure keeps the choices and offers to try again.
 */
export function PracticeCreation({ stage, art, title, description, detail, failure, stages, status, note, children, error, actions }: {
  stage: string;
  art?: ReactNode;
  title: string;
  description?: string;
  /** The confirmed settings, such as "At my level · About 10 replies". */
  detail?: string;
  failure?: { heading: string; body: string };
  stages: readonly { label: string; state: 'done' | 'current' | 'next' }[];
  status: string;
  /** What the learner can do while waiting, such as leave and come back. */
  note?: string;
  /** Extra waiting controls, such as a ready notification. */
  children?: ReactNode;
  error?: string | null;
  actions: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const footer = <View style={layout.actions}>{actions}</View>;
  return <SetupStage stage={stage} actions={width < 640 ? footer : undefined}>
    <View style={layout.brief}>
      {!!art && <View aria-hidden style={[layout.art, height < 720 && layout.artCompact]}>{art}</View>}
      <SetupHeading>{title}</SetupHeading>
      {!!description && <Label variant="muted" style={layout.description}>{description}</Label>}
    </View>
    {!!detail && <Label variant="muted">{detail}</Label>}
    {failure ? <>
      <Label variant="heading">{failure.heading}</Label>
      <Label variant="muted">{failure.body}</Label>
    </> : <>
      <CreationStages stages={stages} label={status} />
      {!!note && <Label variant="muted">{note}</Label>}
      {children}
    </>}
    <StructuredError message={error ?? null} />
    {width >= 640 && footer}
  </SetupStage>;
}

/** The stages of something L2 is preparing, such as a picture or a reading. */
function CreationStages({ stages, label }: { stages: readonly { label: string; state: 'done' | 'current' | 'next' }[]; label: string }) {
  const colors = useColors();
  const current = stages.findIndex(stage => stage.state === 'current');
  return <>
    <View accessibilityRole="progressbar" accessibilityLabel={`${label}. Step ${current + 1} of ${stages.length}`} accessibilityLiveRegion="polite" style={layout.stages}>
      {stages.map(stage => <View key={stage.label} style={layout.row}>
        <StageMark state={stage.state} />
        <Label style={stage.state === 'current' ? layout.name : undefined} color={stage.state === 'current' ? colors.text : colors.muted}>{stage.label}</Label>
      </View>)}
    </View>
    <CreationProgress />
  </>;
}

function StageMark({ state }: { state: 'done' | 'current' | 'next' }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  if (state === 'done') return <Check size={19} color={colors.success} />;
  if (state === 'current' && !reduced) return <ActivityIndicator size="small" color={colors.accent} style={layout.stageMark} />;
  return <View style={layout.stageMark}><View style={[layout.dot, state === 'current'
    ? { backgroundColor: colors.accent, borderColor: colors.accent } : { borderColor: colors.border }]} /></View>;
}

function CreationProgress() {
  const colors = useColors();
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  const position = useAnimatedStyle(() => ({ transform: [{ translateX: `${progress.get() * 200}%` }] }));
  useEffect(() => {
    if (reduced) return;
    progress.set(withRepeat(withTiming(1, { duration: 1300, easing: easing.inOut }), -1, true));
    return () => cancelAnimation(progress);
  }, [progress, reduced]);
  if (reduced) return null;
  return <View aria-hidden style={[layout.track, { backgroundColor: colors.accentSoft }]}>
    <Animated.View style={[layout.pulse, { backgroundColor: colors.accent }, position]} />
  </View>;
}

export const proposalStyles = StyleSheet.create({
  primary: { borderRadius: radius.pill, minHeight: 50 },
  quiet: { alignSelf: 'flex-start', minHeight: control.min, paddingHorizontal: 0 },
});

const layout = StyleSheet.create({
  track: { height: 5, borderRadius: radius.pill, overflow: 'hidden', marginBottom: space.md },
  pulse: { width: '33.33%', height: 5, borderRadius: radius.pill },
  loading: { minHeight: 200, gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  brief: { gap: space.sm, paddingBottom: space.md },
  art: { alignItems: 'center', paddingVertical: space.md },
  artCompact: { paddingVertical: space.xs },
  mark: { alignItems: 'center', justifyContent: 'center' },
  description: { ...typography.body },
  settings: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: space.sm },
  setting: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 54, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  name: { ...typography.label, flexShrink: 1 },
  value: { flex: 1, minWidth: 0, textAlign: 'right', fontSize: 15, lineHeight: 20 },
  heading: { marginTop: space.md, marginBottom: space.xs },
  stages: { gap: space.xs },
  stageMark: { width: 19, height: 19, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  grow: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: control.min },
  primary: { borderRadius: radius.pill, minHeight: 50 },
  actions: { gap: space.sm },
  choices: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  tool: { minHeight: control.min, paddingHorizontal: space.md },
  input: { minHeight: 76, textAlignVertical: 'top' },
});
