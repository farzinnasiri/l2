import { Check, ChevronRight, Dices, PencilLine, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { ActionMenu } from '@/components/action-menu';
import { Sheet } from '@/components/sheet';
import { Button, Label, PressableScale, useColors } from '@/components/ui';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import { haptic } from '@/platform/haptics';
import { L2Face } from '@/platform/sensory/l2-face/l2-face';
import { easing } from '@/theme/motion';
import { control, radius, space, type as typography } from '@/theme/tokens';
import { SetupHeading, SetupStage, StructuredError, StructuredInput } from '../structured-ui';

export function PracticeProposal({ stage, art, eyebrow, title, description, loading, focus, settings, error, primary, surprise, choose, children }: {
  stage: string;
  art?: ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  loading?: string;
  focus?: { label: string; onRemove?: () => void };
  settings: ReactNode;
  error?: string | null;
  primary: { label: string; disabled?: boolean; onPress: () => void };
  surprise?: { disabled?: boolean; onPress: () => void };
  choose?: { disabled?: boolean; onPress: () => void };
  children?: ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width < 640;
  const colors = useColors();
  const actions = <View style={layout.actions}>
    <Button label={primary.label} sound="interaction.confirm" disabled={primary.disabled} style={layout.primary}
      onPress={() => { haptic('light'); primary.onPress(); }} />
    {(surprise || choose) && <View style={layout.choices}>
      {surprise && <Button label="Something else" variant={compact ? 'secondary' : 'ghost'} style={compact ? layout.choice : layout.tool} disabled={surprise.disabled} icon={Dices}
        onPress={() => { haptic('selection'); surprise.onPress(); }} />}
      {choose && <Button label="I’ll choose" variant={compact ? 'secondary' : 'ghost'} style={compact ? layout.choice : layout.tool} disabled={choose.disabled} icon={PencilLine} onPress={choose.onPress} />}
    </View>}
  </View>;
  return <SetupStage stage={stage} actions={compact ? actions : undefined}>
    {loading ? <View style={layout.loading}>
      <L2Face size={72} doing="thinking" />
      <Label variant="muted">{loading}</Label>
    </View> : <View style={[layout.brief, compact && layout.hero]}>
      {!!art && <View aria-hidden style={[layout.art, height < 720 && layout.artCompact]}>{art}</View>}
      {!!eyebrow && <Label variant="caption" color={colors.accent} style={layout.eyebrow}>{eyebrow}</Label>}
      <SetupHeading centered={compact}>{title}</SetupHeading>
      {!!description && <Label variant="muted" style={[layout.description, compact && layout.centered]} accessibilityLiveRegion="polite">{description}</Label>}
    </View>}
    {!!focus && <View style={layout.row}>
      <Label style={layout.grow}>To practise · {focus.label}</Label>
      {focus.onRemove && <Button label="Remove" variant="ghost" onPress={focus.onRemove} />}
    </View>}
    <View style={compact ? [layout.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]
      : [layout.settings, { borderBottomColor: colors.border }]}><View style={compact && layout.settingsRows}>{settings}</View></View>
    <StructuredError message={error ?? null} />
    {!compact && actions}
    {children}
  </SetupStage>;
}

export function difficultyChoices(level: number | null | undefined) {
  return [
    { id: 'simple', label: 'More support' },
    { id: 'adaptive', label: level == null ? 'At my level' : `At my level · ${proficiencyBand(level)}` },
    { id: 'challenge', label: 'A bigger stretch' },
  ] as const;
}

export function ProposalArt({ icon: Icon }: { icon: LucideIcon }) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const size = height < 720 ? 84 : 112;
  if (width < 640) return <View style={{ width: size, height: size }}>
    <L2Face size={size} expression="happy" />
    <View style={[layout.badge, { backgroundColor: colors.accent, borderColor: colors.background }]}><Icon size={18} color={colors.onAccent} strokeWidth={2.2} /></View>
  </View>;
  return <View style={[layout.mark, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSoft }]}>
    <Icon size={size * 0.42} color={colors.accent} strokeWidth={1.6} />
  </View>;
}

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

export function PracticePreparing({ eyebrow, title, body, failure, onRetry, onChange }: {
  eyebrow: string; title: string; body?: string; failure?: string | null; onRetry?: () => void; onChange?: () => void;
}) {
  const colors = useColors();
  return <View style={layout.preparing} accessibilityRole={failure ? undefined : 'progressbar'} accessibilityLabel={failure ? undefined : `${eyebrow}. ${title}`}
    accessibilityLiveRegion="polite">
    <L2Face size={112} expression="happy" doing={failure ? undefined : 'thinking'} />
    <Label variant="caption" color={failure ? colors.danger : colors.accent} style={layout.eyebrow}>{failure ? 'That didn’t work' : eyebrow}</Label>
    <SetupHeading centered>{title}</SetupHeading>
    <Label variant="muted" style={[layout.description, layout.centered]}>{failure ?? body}</Label>
    {failure && <View style={layout.failed}>
      {onRetry && <Button label="Try again" style={layout.primary} onPress={onRetry} />}
      {onChange && <Button label="Change it" variant="secondary" onPress={onChange} />}
    </View>}
  </View>;
}

export type ProposalChoice = { id: string; label: string; detail?: string; selected?: boolean; disabled?: boolean; onPress: () => void };

export function ProposalChooser({ open, title, inputLabel, placeholder, initial, useLabel = 'Use this idea', groups, onUse, onClose, children }: {
  open: boolean;
  title: string;
  inputLabel?: string;
  placeholder?: string;
  initial?: string;
  useLabel?: string;
  groups: { heading?: string; choices: ProposalChoice[] }[];
  onUse?: (text: string) => void;
  onClose: () => void;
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

export function PracticeCreation({ stage, art, title, description, detail, failure, stages, status, note, children, error, actions }: {
  stage: string;
  art?: ReactNode;
  title: string;
  description?: string;
  detail?: string;
  failure?: { heading: string; body: string };
  stages: readonly { label: string; state: 'done' | 'current' | 'next' }[];
  status: string;
  note?: string;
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
  hero: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: space.lg },
  centered: { textAlign: 'center', maxWidth: 420 },
  eyebrow: { fontFamily: 'Inter-SemiBold' },
  badge: { position: 'absolute', right: -6, bottom: -4, width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  preparing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl, paddingBottom: space.xxl },
  failed: { alignSelf: 'stretch', gap: space.sm, paddingTop: space.lg },
  settingsCard: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, overflow: 'hidden', marginBottom: space.xs },
  settingsRows: { marginTop: -StyleSheet.hairlineWidth },
  choice: { flex: 1, minHeight: 46, paddingHorizontal: space.sm },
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
  choices: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: space.sm },
  tool: { minHeight: control.min, paddingHorizontal: space.md },
  input: { minHeight: 76, textAlignVertical: 'top' },
});
