import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Bell, BellCheck, Check, ChevronRight, Dices, Images, MessagesSquare, PencilLine, SlidersHorizontal, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { proficiencyBand } from '@shared/learning-profile/proficiency';
import type { SceneDescriptionComplexity, SceneDescriptionDifficulty } from '@shared/scene-description/model';
import type { SceneDescriptionLength } from '@shared/scene-description/policy';
import { ActionMenu } from '@/components/action-menu';
import { Sheet } from '@/components/sheet';
import { Button, Label, PressableScale, useColors } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { enablePush, pushAvailable } from '@/platform/notifications/push';
import { localValue } from '@/platform/storage/local-value';
import { easing } from '@/theme/motion';
import { control, radius, space, type as typography } from '@/theme/tokens';
import { SceneIllustration } from './scene-illustration';
import type { CoachProfile, SessionPreset } from './structured-model';
import { useStructuredOperation } from './structured-session-state';
import { SetupHeading, SetupStage, StructuredError, StructuredInput, styles, supportOptions } from './structured-ui';
import { newClientTurnId } from './use-coach-conversation';

type Scene = NonNullable<FunctionReturnType<typeof api.domains.scene_description.interface.get>>;
type Settings = { difficulty: SceneDescriptionDifficulty; complexity: SceneDescriptionComplexity; length: SceneDescriptionLength };
type Proposal = Settings & { topic: string; title?: string; focus?: string; learningActivityId?: Id<'masteryMissions'> };
type Preset = Extract<SessionPreset, { kind: 'scene_description' }>;

const complexityOptions = [
  { id: 'focused', label: 'A few details' },
  { id: 'layered', label: 'Several details' },
  { id: 'bustling', label: 'A busy scene' },
] as const;
export const SCENE_REPLY_TARGETS = { quick: 5, standard: 10, extended: 15 } as const satisfies Record<SceneDescriptionLength, number>;
const lengthOptions = [
  { id: 'quick', label: `About ${SCENE_REPLY_TARGETS.quick} replies` },
  { id: 'standard', label: `About ${SCENE_REPLY_TARGETS.standard} replies` },
  { id: 'extended', label: `${SCENE_REPLY_TARGETS.extended} replies or more` },
] as const;

function readSettings(key: string): Settings {
  const defaults: Settings = { difficulty: 'adaptive', complexity: 'layered', length: 'standard' };
  try {
    const saved = JSON.parse(localValue.get(key) ?? '{}') as Partial<Settings>;
    return {
      difficulty: supportOptions.find(item => item.id === saved.difficulty)?.id ?? defaults.difficulty,
      complexity: complexityOptions.find(item => item.id === saved.complexity)?.id ?? defaults.complexity,
      length: lengthOptions.find(item => item.id === saved.length)?.id ?? defaults.length,
    };
  } catch { return defaults; }
}

function Setting<T extends string>({ icon: Icon, label, options, value, disabled, fixed, onChange }: {
  icon: LucideIcon; label: string; options: readonly { id: T; label: string }[]; value: T;
  disabled: boolean; fixed?: boolean; onChange: (id: T) => void;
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
    items={options.map(item => ({ id: item.id, title: item.label, checked: item.id === value }))}
    onSelect={id => {
      const match = options.find(option => option.id === id);
      if (match && match.id !== value) {
        haptic('selection');
        onChange(match.id);
      }
    }}>{row}</ActionMenu>;
}

function SceneBrief({ topic, title }: { topic: string; title: string }) {
  const { height } = useWindowDimensions();
  return <View style={layout.brief}>
    <View aria-hidden style={layout.art}><SceneIllustration topic={topic} compact={height < 720} /></View>
    <SetupHeading>{title}</SetupHeading>
    {!!topic && <Label variant="muted" style={layout.description} accessibilityLiveRegion="polite">
      {topic}{/[.!?…]$/u.test(topic) ? '' : '.'} Describe what you notice.
    </Label>}
  </View>;
}

export function SceneProposal({ profile, preset, activityId, allowed, busy, error, clearError, onCreate }: {
  profile: CoachProfile; preset?: Preset; activityId?: Id<'masteryMissions'>; allowed: boolean; busy: boolean;
  error: string | null; clearError: () => void; onCreate: (proposal: Proposal) => void;
}) {
  const { width } = useWindowDimensions();
  const colors = useColors();
  const [seed] = useState(newClientTurnId);
  const subjects = useQuery(api.domains.scene_description.interface.proposals, { learningProfileId: profile.learningProfileId, seed });
  const learningActivityId = activityId ?? preset?.learningActivityId;
  const settingsKey = `l2:scene-settings:${profile.learningProfileId}`;
  const [remembered] = useState(() => readSettings(settingsKey));
  const [focus, setFocus] = useState(preset?.focus);
  const [difficulty, setDifficulty] = useState(preset?.difficulty ?? remembered.difficulty);
  const [length, setLength] = useState(preset?.length ?? remembered.length);
  const [complexity, setComplexity] = useState(preset?.complexity ?? remembered.complexity);
  const [topicChoice, setTopicChoice] = useState(preset?.topic.trim() || '');
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState('');
  const topic = topicChoice || subjects?.[0]?.topic || '';
  const subject = subjects?.find(item => item.topic === topic);
  const title = subject?.label ?? (learningActivityId ? 'Today’s scene' : 'Your scene');
  const level = profile.proficiencyLevel;
  const support = [
    { id: 'simple', label: 'More support' },
    { id: 'adaptive', label: level == null ? 'At my level' : `At my level · ${proficiencyBand(level)}` },
    { id: 'challenge', label: 'A bigger stretch' },
  ] as const;

  function selectTopic(next: string) {
    setTopicChoice(next);
    setEditing(false);
    clearError();
    haptic('selection');
  }

  function surprise() {
    const options = subjects?.filter(item => !item.id.startsWith('interest-')) ?? [];
    const current = options.findIndex(item => item.topic === topic);
    const next = options[(current + 1) % options.length];
    if (next) selectTopic(next.topic);
  }

  function create() {
    if (!topic || !allowed || busy) return;
    if (!learningActivityId) {
      try { localValue.set(settingsKey, JSON.stringify({ difficulty, complexity, length })); } catch {}
    }
    haptic('light');
    onCreate({ title: subject?.label, topic, difficulty, complexity, length, focus, learningActivityId });
  }

  const actions = <View style={layout.actions}>
    <Button label={busy ? 'Starting your scene…' : error ? 'Try again' : 'Create scene'} sound="interaction.confirm"
      disabled={!allowed || busy || !topic} style={layout.primary} onPress={create} />
    {!learningActivityId && <View style={layout.choices}>
      <Button label="Surprise again" variant="ghost" style={layout.tool} disabled={busy || !subjects} icon={Dices} onPress={surprise} />
      <Button label="I’ll choose" variant="ghost" style={layout.tool} disabled={busy} icon={PencilLine}
        onPress={() => { setInput(subject ? '' : topic); setEditing(true); }} />
    </View>}
  </View>;

  return <SetupStage stage="scene-proposal" actions={width < 640 ? actions : undefined}>
    {topic ? <SceneBrief title={title} topic={topic} /> : <View style={layout.loading}>
      <ActivityIndicator color={colors.accent} />
      <Label variant="muted">Finding a scene for you…</Label>
    </View>}
    {!!focus && <View style={layout.focus}>
      <Label style={layout.grow}>To practise · {focus}</Label>
      <Button label="Remove" variant="ghost" disabled={busy} onPress={() => setFocus(undefined)} />
    </View>}
    <View style={[layout.settings, { borderBottomColor: colors.border }]}>
      <Setting label="Difficulty" icon={SlidersHorizontal} options={support} value={difficulty} fixed={!!learningActivityId} disabled={busy} onChange={setDifficulty} />
      <Setting label="Length" icon={MessagesSquare} options={lengthOptions} value={length} disabled={busy} onChange={setLength} />
      <Setting label="Picture detail" icon={Images} options={complexityOptions} value={complexity} fixed={!!learningActivityId} disabled={busy} onChange={setComplexity} />
    </View>
    <StructuredError message={error} />
    {width >= 640 && actions}
    <Sheet open={editing} title="Choose your scene" variant="adaptive" maxWidth={500} onClose={() => setEditing(false)}
      footer={<Button label="Use this idea" disabled={!input.trim()} onPress={() => selectTopic(input.trim())} />}>
      <View style={layout.actions}>
        <StructuredInput accessibilityLabel="Your idea" placeholder="A family making dinner together…" value={input} multiline
          maxLength={500} style={layout.input} onChangeText={setInput} />
        {subjects?.map(item => <PressableScale accessibilityRole="button" key={item.topic} onPress={() => selectTopic(item.topic)}
          contentStyle={[layout.setting, { borderTopColor: colors.border }]}>
          <Label style={layout.grow}>{item.label}</Label>
          {item.topic === topic && <Check size={18} color={colors.accent} />}
        </PressableScale>)}
      </View>
    </Sheet>
  </SetupStage>;
}

function StageMark({ state }: { state: 'done' | 'current' | 'next' }) {
  const colors = useColors();
  const reduced = useReducedMotion();
  if (state === 'done') return <Check size={19} color={colors.success} />;
  if (state === 'current' && !reduced) return <ActivityIndicator size="small" color={colors.accent} style={layout.mark} />;
  return <View style={layout.mark}><View style={[layout.dot, state === 'current'
    ? { backgroundColor: colors.accent, borderColor: colors.accent } : { borderColor: colors.border }]} /></View>;
}

function DrawingProgress() {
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

export function SceneCreation({ scene, onHome, onEdit }: { scene: Scene; onHome: () => void; onEdit: () => void }) {
  const { width } = useWindowDimensions();
  const colors = useColors();
  const generate = useAction(api.domains.scene_description.actions_interface.generate);
  const register = useMutation(api.domains.notifications.interface.registerDevice);
  const notify = useMutation(api.domains.scene_description.interface.setReadyNotification);
  const operation = useStructuredOperation();
  const { request } = scene;
  const failed = scene.status === 'failed';
  const drawing = scene.status === 'generating';
  const alert = scene.readyNotification;
  const stages = [
    { label: drawing ? 'Scene planned' : scene.status === 'queued' ? 'Waiting to start' : 'Planning the scene', state: drawing ? 'done' : 'current' },
    { label: 'Drawing the picture', state: drawing ? 'current' : 'next' },
  ] as const;
  const status = scene.status === 'queued' ? 'Waiting to start' : drawing ? 'Drawing the picture' : 'Planning the scene';
  const length = lengthOptions.find(item => item.id === (request.length ?? 'standard'))?.label;
  const difficulty = supportOptions.find(item => item.id === request.difficulty)?.detail;

  function retry() {
    void operation.run(async () => {
      const { title, topic, difficulty, complexity, length, focus } = request;
      const result = await generate({ title, topic, difficulty, complexity, length, focus,
        coachSessionId: scene.coachSessionId, clientRequestId: scene.clientRequestId,
        learningActivityId: scene.masteryMissionId, background: true });
      if (!result || result.status === 'failed') throw new Error('Try again.');
    }, 'Couldn’t restart your picture. Your choices are saved.');
  }

  function toggleAlert() {
    void operation.run(async () => {
      if (!alert && await enablePush(register) !== 'granted') throw new Error('Notifications unavailable.');
      await notify({ id: scene._id, enabled: !alert });
      haptic('selection');
    }, 'Notifications are unavailable. You can still return from Today.');
  }

  const actions = <View style={layout.actions}>
    {failed && <>
      <Button label={operation.busy ? 'Starting again…' : 'Try again'} disabled={operation.busy} onPress={retry} style={layout.primary} />
      <Button label="Edit scene" variant="secondary" disabled={operation.busy} onPress={onEdit} />
    </>}
    <Button label="Back to Today" variant={failed ? 'ghost' : 'secondary'} onPress={onHome} />
  </View>;
  return <View style={[styles.fill, Platform.OS === 'web' && (width >= 640 ? styles.threadHeadWide : styles.threadHeadCompact)]}>
    <SetupStage stage="scene-progress" actions={width < 640 ? actions : undefined}>
      <SceneBrief title={request.title ?? 'Your scene'} topic={request.topic ?? ''} />
      <Label variant="muted">{difficulty} · {length}</Label>
      {failed ? <>
        <Label variant="heading">{scene.error === 'planning' ? 'We couldn’t plan the scene.' : 'We couldn’t draw the picture.'}</Label>
        <Label variant="muted">Your choices are saved. Try again or change your idea.</Label>
      </> : <>
        <View accessibilityRole="progressbar" accessibilityLabel={`${status}. Step ${drawing ? 2 : 1} of 2`} accessibilityLiveRegion="polite" style={layout.stages}>
          {stages.map(stage => <View key={stage.label} style={layout.focus}>
            <StageMark state={stage.state} />
            <Label style={stage.state === 'current' ? layout.name : undefined} color={stage.state === 'current' ? colors.text : colors.muted}>{stage.label}</Label>
          </View>)}
        </View>
        <DrawingProgress />
        <Label variant="muted">You can leave now. Your scene will be in Today and History.</Label>
        {pushAvailable && <Button icon={alert ? BellCheck : Bell} label={alert ? 'We’ll notify you · Turn off' : 'Notify me when it’s ready'}
          disabled={operation.busy} variant="ghost" style={layout.notify} onPress={toggleAlert} />}
      </>}
      <StructuredError message={operation.error} />
      {width >= 640 && actions}
    </SetupStage>
  </View>;
}

const layout = StyleSheet.create({
  track: { height: 5, borderRadius: radius.pill, overflow: 'hidden', marginBottom: space.md },
  pulse: { width: '33.33%', height: 5, borderRadius: radius.pill },
  loading: { minHeight: 200, gap: space.sm, alignItems: 'center', justifyContent: 'center' },
  brief: { gap: space.sm, paddingBottom: space.md },
  art: { alignItems: 'center', paddingVertical: space.md },
  description: { ...typography.body },
  settings: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: space.sm },
  setting: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 54, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  name: { ...typography.label, flexShrink: 1 },
  value: { flex: 1, minWidth: 0, textAlign: 'right', fontSize: 15, lineHeight: 20 },
  stages: { gap: space.xs },
  mark: { width: 19, height: 19, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  notify: { alignSelf: 'flex-start', minHeight: control.min, paddingHorizontal: 0 },
  grow: { flex: 1 },
  focus: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: control.min },
  primary: { borderRadius: radius.pill, minHeight: 50 },
  actions: { gap: space.sm },
  choices: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' },
  tool: { minHeight: control.min, paddingHorizontal: space.md },
  input: { minHeight: 76, textAlignVertical: 'top' },
});
