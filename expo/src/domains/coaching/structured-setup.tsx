import { useAction, useMutation, useQuery } from 'convex/react';
import { BookOpen, CalendarClock, CircleHelp, Dices, Handshake, History, ListTree, MessageCircleMore, MessagesSquare, RefreshCcw, Scale, ScanEye, SlidersHorizontal, Sparkles, Store, Target, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { readGuidedLearningSetupCache, writeGuidedLearningSetupCache, type GuidedLearningSetupContextCache } from '@/domains/guided-learning/setup-context-cache';
import { Button, Label, Waiting } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { COMMUNICATION_FAMILIES } from '@shared/guided-learning/communication_catalog';
import { LANGUAGE_ESSENTIAL_INDEX } from '@shared/guided-learning/essentials_index';
import type { LearningTarget } from '@shared/guided-learning/learning_target';
import { customLearningTarget, LEARNING_TARGET_CATEGORIES } from '@/domains/guided-learning/learning-target-catalog';
import type { GuidedLearningDifficulty } from '@shared/guided-learning/model';
import { guidedLearningTopicRequiresAudio, type GuidedLearningSelectionInput } from '@shared/guided-learning/topic';
import { LANGUAGES } from '@shared/learning-profile/languages';
import { PROFICIENCY_LEVELS, learningContentLevel } from '@shared/learning-profile/proficiency';
import type { RoleplayCastMode, RoleplayDifficulty } from '@shared/roleplay/model';
import { roleplaySituations, type RoleplayChannel, type RoleplayExerciseRef } from './structured-roleplay-situations';
import { pickSituationVariation } from '@shared/roleplay/surprise_situations';
import type { SceneDescriptionComplexity, SceneDescriptionDifficulty } from '@shared/scene-description/model';
import type { SceneDescriptionLength } from '@shared/scene-description/policy';
import { localValue } from '@/platform/storage/local-value';
import { sceneSubjectsForLearner } from '@/domains/scene-description/subjects';
import { newClientTurnId } from './use-coach-conversation';
import { startAllowed, structuredError, type ActivityEntry, type Availability, type CoachProfile, type SessionPreset, type TextMode } from './structured-model';
import { Choice, Options, SetupActions, SetupHeading, SetupStage, StructuredError, StructuredInput, StructuredPage, styles, supportOptions } from './structured-ui';

type SetupProps = {
  mode: TextMode;
  profile: CoachProfile;
  availability: Availability | undefined;
  activity?: ActivityEntry;
  preset?: SessionPreset;
  onOpen: (id: Id<'coachSessions'>) => void;
};

function useLaunch({ profile, onOpen, mode, availability }: SetupProps) {
  const create = useMutation(api.domains.coaching.interface.createGeneral);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const parent = useRef<Id<'coachSessions'> | null>(null);
  const flight = useRef(false);
  const pending = useRef<{ key: string; requestId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const allowed = startAllowed(mode, availability);

  async function run(work: () => Promise<void>, fallback: string) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError(null);
    try { await work(); }
    catch (reason) { setError(structuredError(reason, fallback)); }
    finally { flight.current = false; setBusy(false); }
  }

  async function ensureParent() {
    parent.current ??= (await create({ learningProfileId: profile.learningProfileId })).id;
    return parent.current;
  }

  function launch(key: string, start: (coachSessionId: Id<'coachSessions'>, clientRequestId: string) => Promise<Id<'coachSessions'>>) {
    if (!allowed) return;
    return run(async () => {
      if (pending.current?.key !== key) pending.current = { key, requestId: newClientTurnId() };
      const clientRequestId = pending.current.requestId;
      const id = await ensureParent();
      const openedId = await runWithOneTransientRetry(() => start(id, clientRequestId));
      if (mounted.current) onOpen(openedId);
    }, 'Couldn’t start this session. Your choices are still here.');
  }

  return { busy, error, clearError: () => setError(null), run, ensureParent, launch, allowed };
}

export function StructuredSetup(props: SetupProps) {
  return <>
    {!startAllowed(props.mode, props.availability) && <View style={{ paddingHorizontal: 16, paddingVertical: 6, alignItems: 'center' }}>
      <Label variant="muted">{props.availability ? 'This activity isn’t available right now' : 'Checking Coach Access…'}</Label>
    </View>}
    {props.mode === 'roleplay' ? <RoleplaySetup {...props} /> : props.mode === 'guided_learning'
      ? <GuidedSetup {...props} /> : <SceneSetup {...props} />}
  </>;
}

const castOptions = [
  { id: 'auto', label: 'Auto' },
  { id: 'one', label: 'One person' },
  { id: 'multi', label: 'Multiple people' },
  { id: 'moving', label: 'Moving scene' },
] as const;
const pressure = { simple: 'gentle', adaptive: 'realistic', challenge: 'chaotic' } as const;

const channelOptions = [
  { id: 'call', label: 'Practice Call' },
  { id: 'text_messages', label: 'Practice Text' },
  { id: 'in_person', label: 'In Person' },
] as const;

function RoleplaySetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const preset: (Extract<SessionPreset, { kind: 'roleplay' }> & {
    channel?: RoleplayChannel;
    exerciseRef?: RoleplayExerciseRef;
    briefGoals?: string[];
  }) | undefined = launch?.kind === 'roleplay' ? launch : undefined;
  const setup = useLaunch(props);
  const generate = useAction(api.domains.roleplay.actions_interface.generateScenario);
  const suggest = useAction(api.domains.roleplay.actions_interface.suggestSituation);
  const start = useMutation(api.domains.roleplay.interface.start);
  const handoffTarget = props.preset?.kind === 'roleplay' && props.preset.editableSkill ? props.preset.learningFocus : undefined;
  const prescribed = Boolean(preset && !handoffTarget);
  const [stage, setStage] = useState(handoffTarget ? 'moment' : preset ? 'review' : 'path');
  const [path, setPath] = useState<'situation' | 'skill'>(handoffTarget ? 'skill' : 'situation');
  const [bucket, setBucket] = useState(roleplaySituations[1]);
  const [scene, setScene] = useState(bucket.scenes[0]);
  const [custom, setCustom] = useState(handoffTarget ? '' : preset?.situation ?? '');
  const handoffCategory = LEARNING_TARGET_CATEGORIES.find(item => item.id === handoffTarget?.categoryId) ?? LEARNING_TARGET_CATEGORIES[0];
  const [category, setCategory] = useState(handoffCategory);
  const [skill, setSkill] = useState<LearningTarget>(handoffTarget ?? category.targets[0]);
  const [customSkill, setCustomSkill] = useState('');
  const [difficulty, setDifficulty] = useState<RoleplayDifficulty>(preset?.difficulty ?? 'adaptive');
  const [selectedChannel, setChannel] = useState<RoleplayChannel>();
  const channel = selectedChannel ?? preset?.channel
    ?? (path === 'situation' && !custom.trim() ? scene.channel : undefined)
    ?? 'in_person';
  const [cast, setCast] = useState<RoleplayCastMode | 'auto'>(preset?.castMode ?? 'auto');
  const [automaticCast] = useState(() => castOptions[1 + Math.floor(Math.random() * 3)].id as RoleplayCastMode);
  const presetFocus = prescribed && props.preset?.kind === 'roleplay' ? props.preset.learningFocus : undefined;
  const focus = presetFocus ?? (path === 'skill' ? customSkill.trim() ? customLearningTarget(customSkill) : skill : undefined);
  const situationLabel = focus?.label ?? (custom.trim() || scene.title);
  const canSuggest = props.availability?.capabilities.roleplay_suggestion.allowed === true;
  const stages = ['path', 'family', 'moment', 'difficulty', 'cast', 'review'];
  const index = stages.indexOf(stage);
  const progress = !prescribed && index > 0 ? {
    steps: path === 'skill' ? ['Family', 'Skill', 'Support', 'People', 'Review'] : ['Setting', 'Moment', 'Support', 'People', 'Review'],
    activeStep: index - 1,
  } : null;
  const [suggesting, setSuggesting] = useState(false);

  function suggestSituation(mode: 'surprise' | 'remix' | 'shape') {
    if (!canSuggest || setup.busy) return;
    setSuggesting(true);
    void setup.run(async () => {
      const source = mode === 'surprise' ? roleplaySituations[Math.floor(Math.random() * roleplaySituations.length)] : bucket;
      const seed = mode === 'surprise' ? source.scenes[Math.floor(Math.random() * source.scenes.length)] : scene;
      const coachSessionId = await setup.ensureParent();
      setCustom(await suggest({ coachSessionId, clientRequestId: newClientTurnId(), mode, bucket: source.label,
        baseSituation: mode === 'shape' ? custom.trim() : seed.seed,
        variation: mode === 'shape' ? undefined : pickSituationVariation() }));
      setBucket(source);
      setScene(seed);
      setPath('situation');
      setStage('moment');
    }, 'Couldn’t suggest a situation.').finally(() => setSuggesting(false));
  }

  function launchRoleplay() {
    const focusedSituation = focus ? `Create a realistic situation where the participant needs to ${focus.outcome.toLowerCase()}` : '';
    const request = {
      situation: (presetFocus ? custom.trim() : focusedSituation) || custom.trim() || scene.seed,
      learningFocus: focus,
      pressure: prescribed && preset ? preset.pressure : pressure[difficulty],
      difficulty,
      castMode: channel === 'in_person' ? cast === 'auto' ? automaticCast : cast : 'one' as const,
      channel,
      exerciseRef: preset?.exerciseRef,
      briefGoals: preset?.briefGoals,
      learningActivityId: props.activity?.id,
    };
    void setup.launch(JSON.stringify(request), async (coachSessionId, clientRequestId) => {
      const created = await generate({ ...request, coachSessionId, clientRequestId });
      if (!created?.coachSessionId || !['ready', 'active', 'completed'].includes(created.status)) throw new Error('Roleplay is unavailable.');
      if (created.status === 'ready' && channel !== 'call') await start({ roleplaySessionId: created._id });
      return created.coachSessionId;
    });
  }

  if (setup.busy && !suggesting) return <StructuredPage setup>
    <Waiting label="Building your moment…" />
    <Label variant="title">{situationLabel}</Label>
    <Label variant="muted">{supportOptions.find(item => item.id === difficulty)?.label} · {castOptions.find(item => item.id === cast)?.label}</Label>
  </StructuredPage>;
  return <SetupStage stage={stage} progress={progress}
    actions={index > 0 && <SetupActions onBack={prescribed ? undefined : () => setStage(stages[index - 1])}
      onContinue={stage === 'review' ? launchRoleplay : () => setStage(stages[index + 1])}
      label={stage === 'review' ? channel === 'call' ? 'Prepare call' : channel === 'text_messages' ? 'Open conversation' : 'Start roleplay' : stage === 'cast' ? 'Review' : 'Continue'}
      disabled={setup.busy || stage === 'review' && !setup.allowed} />}>
    {stage === 'path' && <>
      <SetupHeading>New roleplay</SetupHeading>
      <Label variant="muted" style={styles.setupIntro}>Start from a real moment or a skill you want to use.</Label>
      <Choice icon={Dices} primary label={suggesting ? 'Finding a moment…' : 'Surprise me'} detail="L2 chooses a useful situation"
        disabled={!canSuggest || setup.busy} onPress={() => suggestSituation('surprise')} />
      <Choice icon={Store} label="Choose a situation" detail="Pick a setting, then a challenge" disabled={setup.busy}
        onPress={() => { setPath('situation'); setStage('family'); }} />
      <Choice icon={Target} label="Train a skill" detail="Choose what you want to handle" disabled={setup.busy}
        onPress={() => { setPath('skill'); setStage('family'); }} />
    </>}
    {stage === 'family' && (path === 'situation' ? <>
      <SetupHeading>Where are you?</SetupHeading>
      <Label variant="muted">Choose the kind of real-life setting.</Label>
      <View style={styles.actions}>{roleplaySituations.map(item => <Choice key={item.id} label={item.label} selected={item === bucket}
        onPress={() => { setBucket(item); setScene(item.scenes[0]); setCustom(''); }} />)}</View>
    </> : <>
      <SetupHeading>What kind of skill?</SetupHeading>
      <Label variant="muted">Choose one family. You’ll pick the exact outcome next.</Label>
      <View style={styles.actions}>{LEARNING_TARGET_CATEGORIES.map(item => <Choice key={item.id} label={item.label} selected={item === category}
        onPress={() => { setCategory(item); setSkill(item.targets[0]); setCustomSkill(''); }} />)}</View>
    </>)}
    {stage === 'moment' && (path === 'situation' ? <>
      <SetupHeading>What happens?</SetupHeading>
      {bucket.scenes.map(item => <Choice key={item.id} label={item.title} detail={item.seed} selected={!custom.trim() && item === scene}
        disabled={setup.busy} onPress={() => { setScene(item); setCustom(''); }} />)}
      <StructuredInput accessibilityLabel="Your own situation" placeholder="Write your own situation…" maxLength={700}
        multiline editable={!setup.busy} value={custom} onChangeText={setCustom} />
      {custom.length > 0 && <Button label="Clear" variant="ghost" disabled={setup.busy} onPress={() => setCustom('')} />}
      {canSuggest && <View style={styles.actions}>
        <Button label={suggesting ? 'Finding a moment…' : 'Remix'} variant="secondary" disabled={setup.busy} onPress={() => suggestSituation('remix')} />
        <Button label="Shape my idea" variant="ghost" disabled={setup.busy || !custom.trim()} onPress={() => suggestSituation('shape')} />
      </View>}
    </> : <>
      <SetupHeading>What do you want to handle?</SetupHeading>
      {(handoffTarget && category === handoffCategory && !category.targets.some(item => item.id === handoffTarget.id) ? [handoffTarget, ...category.targets] : category.targets).map(item => <Choice key={item.id} label={item.label} detail={item.outcome} selected={!customSkill.trim() && item.id === skill.id}
        onPress={() => { setSkill(item); setCustomSkill(''); }} />)}
      <StructuredInput accessibilityLabel="Something specific" placeholder="e.g. explain a medical symptom" maxLength={120} value={customSkill} onChangeText={setCustomSkill} />
    </>)}
    {stage === 'difficulty' && <>
      <SetupHeading>How demanding?</SetupHeading>
      <Label variant="muted">This changes the language, pace, and amount of pressure.</Label>
      <Options options={supportOptions} value={difficulty} onChange={setDifficulty} />
    </>}
    {stage === 'cast' && <>
      <SetupHeading>Who is in the scene?</SetupHeading>
      <Label variant="muted">Let L2 decide, or choose the social shape yourself.</Label>
      <Options options={castOptions} value={cast} onChange={setCast} />
    </>}
    {stage === 'review' && <>
      <SetupHeading>{prescribed ? 'Your prescribed roleplay' : situationLabel}</SetupHeading>
      <Label variant="muted">{prescribed ? situationLabel : 'L2 will build a real exchange around this moment.'}</Label>
      <Label>Support · {supportOptions.find(item => item.id === difficulty)?.label}</Label>
      {prescribed && preset && <Label>Pressure · {preset.pressure[0].toUpperCase() + preset.pressure.slice(1)}</Label>}
      <Options options={channelOptions} value={channel} onChange={setChannel} />
      {channel === 'in_person' && <Label>People · {cast === 'auto' ? 'L2 chooses' : castOptions.find(item => item.id === cast)?.label}</Label>}
    </>}
    <StructuredError message={setup.error} />
  </SetupStage>;
}

const complexityOptions = [
  { id: 'focused', label: 'Focused' },
  { id: 'layered', label: 'Layered' },
  { id: 'bustling', label: 'Bustling' },
] as const;
const lengthOptions = [
  { id: 'quick', label: 'Quick', detail: 'About 5 replies' },
  { id: 'standard', label: 'Standard', detail: 'About 10 replies' },
  { id: 'extended', label: 'Extended', detail: '15 replies or more' },
] as const;

type SceneSettings = { difficulty: SceneDescriptionDifficulty; complexity: SceneDescriptionComplexity; length: SceneDescriptionLength };
const defaultSceneSettings: SceneSettings = { difficulty: 'adaptive', complexity: 'layered', length: 'standard' };

/** The last choices on this device, so "Surprise me" starts the kind of scene this learner prefers. */
function readSceneSettings(key: string): SceneSettings {
  try {
    const stored = JSON.parse(localValue.get(key) ?? '{}') as Partial<SceneSettings>;
    const known = <T extends string>(options: readonly { id: T }[], value: unknown, fallback: T) =>
      options.find(option => option.id === value)?.id ?? fallback;
    return {
      difficulty: known(supportOptions, stored.difficulty, defaultSceneSettings.difficulty),
      complexity: known(complexityOptions, stored.complexity, defaultSceneSettings.complexity),
      length: known(lengthOptions, stored.length, defaultSceneSettings.length),
    };
  } catch { return defaultSceneSettings; }
}

function SceneSetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const preset: Extract<SessionPreset, { kind: 'scene_description' }> | undefined = launch?.kind === 'scene_description' ? launch : undefined;
  const setup = useLaunch(props);
  const generate = useAction(api.domains.scene_description.actions_interface.generate);
  const play = useInteractionSound();
  const settingsKey = `l2:scene-settings:${props.profile.learningProfileId}`;
  const [remembered] = useState(() => readSceneSettings(settingsKey));
  const [stage, setStage] = useState(preset ? 'review' : 'choice');
  const [topic, setTopic] = useState(preset?.topic ?? '');
  const [focus, setFocus] = useState(preset?.focus);
  const [difficulty, setDifficulty] = useState(preset?.difficulty ?? remembered.difficulty);
  const [complexity, setComplexity] = useState(preset?.complexity ?? remembered.complexity);
  const [length, setLength] = useState(preset?.length ?? remembered.length);
  const subjects = sceneSubjectsForLearner({ interestAreas: props.profile.interestAreas, interests: props.profile.interests });
  const steps = ['Subject', 'Practice', 'Review'];
  const stages = ['choice', 'topic', 'practice', 'review'];
  const index = stages.indexOf(stage);
  const supportLabel = supportOptions.find(item => item.id === difficulty)?.label;
  const lengthLabel = lengthOptions.find(item => item.id === length)?.label;

  function createScene() {
    // A scene from today's plan has its own settings, which say nothing about what the learner prefers.
    if (!props.activity) try { localValue.set(settingsKey, JSON.stringify({ difficulty, complexity, length })); } catch {}
    const request = { topic: topic.trim() || undefined, difficulty, complexity, length, focus, learningActivityId: props.activity?.id };
    void setup.launch(JSON.stringify(request), async (coachSessionId, clientRequestId) => {
      const created = await generate({ ...request, coachSessionId, clientRequestId });
      if (!created?.coachSessionId || created.status !== 'ready') throw new Error('Scene is unavailable.');
      return created.coachSessionId;
    });
  }

  if (setup.busy) return <Waiting label="Creating your scene…" />;
  if (setup.error) return <SetupStage stage="failed"
    actions={<SetupActions label="Try again" onBack={setup.clearError} disabled={!setup.allowed}
      onContinue={() => { play('interaction.confirm'); createScene(); }} />}>
      <SetupHeading>Couldn’t create your scene</SetupHeading>
      <Label variant="muted">{topic.trim() || 'A surprise scene'} · {supportLabel} · {lengthLabel}</Label>
      <StructuredError message={setup.error} />
  </SetupStage>;
  return <SetupStage stage={stage} progress={index > 0 ? { steps, activeStep: index - 1 } : null}
    actions={index > 0 && <SetupActions onBack={() => setStage(stages[index - 1])} onContinue={stage === 'review' ? createScene : () => setStage(stages[index + 1])}
      label={stage === 'review' ? 'Create scene' : stage === 'practice' ? 'Review' : 'Continue'} disabled={stage === 'review' && !setup.allowed} />}>
    {stage === 'choice' && <>
      <SetupHeading>New scene</SetupHeading>
      <Label variant="muted" style={styles.setupIntro}>L2 will make an image, then help you describe what you notice.</Label>
      <Choice icon={Sparkles} primary label="Surprise me" detail={`L2 chooses the picture · ${supportLabel} · ${lengthLabel}`} disabled={!setup.allowed} onPress={createScene} />
      <Choice icon={SlidersHorizontal} label="I'll choose" detail="Choose the subject, support and length" onPress={() => setStage('topic')} />
    </>}
    {stage === 'topic' && <>
      <SetupHeading>What should we look at?</SetupHeading>
      <Label variant="muted">Pick a subject, write your own, or leave it open.</Label>
      <View style={styles.actions}>
        {subjects.map(subject => <Choice key={subject.id} label={subject.label} selected={topic === subject.topic}
          onPress={() => setTopic(topic === subject.topic ? '' : subject.topic)} />)}
      </View>
      <StructuredInput accessibilityLabel="Your idea" placeholder="A train station, a family cooking, or leave this open…" value={topic}
        multiline maxLength={500} onChangeText={setTopic} />
    </>}
    {stage === 'practice' && <>
      <SetupHeading>How do you want to practise?</SetupHeading>
      <Label variant="muted">Support changes how much L2 shows you before you try.</Label>
      <Options options={supportOptions} value={difficulty} onChange={setDifficulty} />
      <Label variant="muted">You can finish earlier whenever you like.</Label>
      <Options options={lengthOptions} value={length} onChange={setLength} />
    </>}
    {stage === 'review' && <>
      <SetupHeading>{topic.trim() || 'A surprise scene'}</SetupHeading>
      <Label variant="muted">{supportLabel} · {lengthLabel}</Label>
      {!!focus && <View style={styles.actions}>
        <Label>To practise · {focus}</Label>
        <Button label="Remove" variant="ghost" onPress={() => setFocus(undefined)} />
      </View>}
      <Label variant="muted">How much is in the picture</Label>
      <Options options={complexityOptions} value={complexity} onChange={setComplexity} />
    </>}
  </SetupStage>;
}

function GuidedSetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const preset = launch?.kind === 'guided_learning' ? launch : undefined;
  const setup = useLaunch(props);
  const start = useAction(api.domains.guided_learning.actions_interface.start);
  const focused = Boolean(preset && !preset.selection);
  const [category, setCategory] = useState(() => LEARNING_TARGET_CATEGORIES.find(item => item.id === preset?.target.categoryId) ?? LEARNING_TARGET_CATEGORIES[0]);
  const [focusedTarget, setFocusedTarget] = useState<LearningTarget | null>(preset?.target ?? null);
  const [customTarget, setCustomTarget] = useState(preset?.target.id === 'custom' ? preset.target.label : '');
  const editableTarget = customTarget.trim() ? customLearningTarget(customTarget) : focusedTarget;
  const initialSelection = preset?.selection;
  const initialChapter = LANGUAGE_ESSENTIAL_INDEX.find(item => item.id === initialSelection?.topicId);
  const [path, setPath] = useState<'essentials' | 'skills'>(initialSelection?.familyId ? 'skills' : 'essentials');
  const [stage, setStage] = useState(preset ? 'review' : 'path');
  const [parent, setParent] = useState<Id<'coachSessions'> | null>(null);
  const liveContext = useQuery(api.domains.guided_learning.interface.getSetupContext, parent ? { coachSessionId: parent } : 'skip');
  const cacheKey = props.profile.learningProfileId;
  const [cached, setCached] = useState(() => ({ key: cacheKey, value: readGuidedContext(cacheKey) }));
  useEffect(() => {
    if (liveContext) writeGuidedContext(cacheKey, liveContext);
    setCached({ key: cacheKey, value: liveContext ?? readGuidedContext(cacheKey) });
  }, [cacheKey, liveContext]);
  const context = liveContext ?? (cached.key === cacheKey ? cached.value : undefined);
  const wide = useWindowDimensions().width >= 640;
  const level = learningContentLevel(context?.proficiencyLevel ?? props.profile.proficiencyLevel ?? 1);
  const language = context?.languageCode ?? props.profile.learningLanguage;
  const [chapterLevel, setChapterLevel] = useState(initialChapter?.levelId ?? level);
  const [chapterId, setChapterId] = useState<string | null>(initialChapter?.id ?? null);
  const [slot, setSlot] = useState<string | null>(initialSelection?.mode === 'lesson' ? 'lesson' : initialSelection?.practiceSlotId ?? null);
  const [family, setFamily] = useState(() => COMMUNICATION_FAMILIES.find(item => item.id === initialSelection?.familyId) ?? COMMUNICATION_FAMILIES[0]);
  const [targetId, setTargetId] = useState(initialSelection?.targetId ?? family.targets[0].id);
  const [difficulty, setDifficulty] = useState<GuidedLearningDifficulty>(preset?.difficulty ?? 'adaptive');
  const chapters = LANGUAGE_ESSENTIAL_INDEX.filter(item => item.languageCode === language && item.levelId === chapterLevel);
  const chapter = chapters.find(item => item.id === chapterId) ?? chapters.find(item => !guidedLearningTopicRequiresAudio(item.id));
  const chapterProgress = context?.progress ?? [];
  const progress = chapterProgress.find(item => item.topicId === chapter?.id);
  const communication = family.targets.find(item => item.id === targetId) ?? family.targets[0];
  const slots = chapter ? Array.from({ length: chapter.practiceCount }, (_, index) => `${chapter.id}.practice-${index + 1}`) : [];
  const lesson = slot === 'lesson' || !slot && !progress?.lessonCompletedAt;
  const nextSlot = slots.find(id => !progress?.passedPracticeSlotIds.includes(id));
  const selectedSlot = !lesson ? slot ?? nextSlot ?? null : null;
  const topicId = `${language}.communication.${family.id}.${communication.id}.l${level}`;
  const [editingPreset, setEditingPreset] = useState(false);
  const request: { target: LearningTarget; selection?: GuidedLearningSelectionInput; difficulty: GuidedLearningDifficulty } | undefined =
    focused ? editableTarget ? { target: editableTarget, difficulty } : undefined
      : preset && !editingPreset ? { target: preset.target, selection: preset.selection, difficulty: preset.difficulty } : path === 'skills' ? {
      target: { id: topicId, categoryId: family.id, label: communication.label, outcome: communication.outcome, strategy: 'communication' },
      selection: { mode: 'practice', topicId, practiceSlotId: null, familyId: family.id, targetId: communication.id },
      difficulty,
    } : chapter ? {
      target: { id: chapter.id, categoryId: 'language_essentials', label: chapter.title, outcome: chapter.outcome, strategy: 'systems' },
      selection: { mode: lesson ? 'lesson' : 'practice', topicId: chapter.id, practiceSlotId: selectedSlot },
      difficulty: 'adaptive',
    } : undefined;
  const stages = focused ? ['category', 'focused-target', 'support', 'review'] : path === 'essentials' ? ['path', 'level', 'chapter', 'session', 'review'] : ['path', 'family', 'target', 'support', 'review'];
  const steps = focused ? ['Area', 'Target', 'Support', 'Review'] : path === 'essentials' ? ['Level', 'Chapter', 'Session', 'Review'] : ['Area', 'Target', 'Support', 'Review'];
  const index = stages.indexOf(stage);
  const mode = request?.selection?.mode ?? 'practice';

  function openChapters() {
    setPath('essentials');
    setStage('level');
    setChapterLevel(level);
    if (!parent) void setup.run(async () => { setParent(await setup.ensureParent()); }, 'Couldn’t get your chapters. Try again.');
  }

  function startLearning() {
    if (!request) return;
    const payload = { ...request, learningActivityId: props.activity?.id };
    void setup.launch(JSON.stringify(payload), async (coachSessionId, clientRequestId) => {
      const created = await start({ ...payload, coachSessionId, clientRequestId });
      if (!created?.coachSessionId || !['active', 'completed'].includes(created.status)) throw new Error('Learning session is unavailable.');
      return created.coachSessionId;
    });
  }

  if ((setup.busy && (stage === 'review' || !context)) || ((stage === 'level' || stage === 'session') && parent && !context)) {
    return <Waiting label={stage === 'review' ? `Starting ${request?.target.label ?? 'your session'}…` : 'Getting your chapters…'} />;
  }

  return <SetupStage stage={stage}
    progress={focused || index > 0 ? { steps, activeStep: focused ? index : index - 1 } : null}
    actions={(index > 0 || focused) && <SetupActions onBack={index > 0 ? () => {
      setEditingPreset(true);
      if (stage === 'review' && path === 'essentials' && !focused && !parent) {
        void setup.run(async () => { setParent(await setup.ensureParent()); }, 'Couldn’t get your chapters. Try again.');
      }
      setStage(stages[index - 1]);
    } : undefined}
      label={stage === 'review' ? focused ? 'Start learning' : `Start ${mode}` : stage === 'session' || stage === 'support' ? 'Review' : 'Continue'}
      disabled={stage === 'review' ? !request || !setup.allowed : stage === 'level' ? !context
        : stage === 'focused-target' ? !editableTarget : stage === 'chapter' ? !chapter : stage === 'session' && !lesson && !selectedSlot}
      onContinue={stage === 'review' ? startLearning : () => setStage(stages[index + 1])} />}>
    {stage === 'path' && <>
      <SetupHeading>Learn with L2</SetupHeading>
      <View style={styles.introChoices}>
        <Choice icon={BookOpen} label="Language essentials" detail={`${LANGUAGES[language].label}, chapter by chapter`} onPress={openChapters} />
        <Choice icon={Target} label="Communication skills" detail="Practice something you need to do"
          onPress={() => { setPath('skills'); setStage('family'); }} />
      </View>
    </>}
    {stage === 'level' && <>
      <SetupHeading>{LANGUAGES[language].label} essentials</SetupHeading>
      <View style={wide ? styles.setupGridWide : styles.setupGrid}>
        {PROFICIENCY_LEVELS.filter(item => item.id > 0).map(item => {
          const topics = LANGUAGE_ESSENTIAL_INDEX.filter(chapter => chapter.languageCode === language && chapter.levelId === item.id);
          const complete = topics.filter(chapter => chapterProgress.some(entry => entry.topicId === chapter.id
            && entry.lessonCompletedAt && entry.passedPracticeSlotIds.length >= chapter.practiceCount)).length;
          return <Choice key={item.id} style={wide ? styles.setupGridCell : undefined} label={item.title} selected={item.id === chapterLevel} disabled={item.id > level}
            detail={item.id > level ? 'Locked' : item.id === level ? 'Your level' : `${complete}/${topics.length}`}
            onPress={() => { setChapterLevel(item.id); setChapterId(null); setSlot(null); }} />;
        })}
      </View>
      {!!setup.error && <Button label="Retry chapter progress" variant="secondary" onPress={openChapters} />}
    </>}
    {stage === 'chapter' && <>
      <SetupHeading>{PROFICIENCY_LEVELS.find(item => item.id === chapterLevel)?.title}</SetupHeading>
      <Label variant="muted">Choose a chapter.</Label>
      <View style={wide ? styles.setupGridWide : styles.setupGrid}>
        {chapters.map(item => {
          const saved = chapterProgress.find(entry => entry.topicId === item.id);
          const needsAudio = guidedLearningTopicRequiresAudio(item.id);
          const count = saved?.passedPracticeSlotIds.length ?? 0;
          return <Choice key={item.id} style={wide ? styles.setupGridCell : undefined} label={item.title} selected={chapter?.id === item.id}
            detail={needsAudio ? 'Listening and speaking support coming later' : !saved?.lessonCompletedAt ? `Lesson + ${item.practiceCount} practices`
              : count >= item.practiceCount ? 'Complete' : `${count} of ${item.practiceCount} practices`}
            disabled={needsAudio} onPress={() => { setChapterId(item.id); setSlot(null); }} />;
        })}
      </View>
    </>}
    {stage === 'session' && chapter && <>
      <SetupHeading>{chapter.title}</SetupHeading>
      <Label variant="muted">{chapter.outcome}</Label>
      <Choice label="Lesson" selected={lesson} detail={progress?.lessonCompletedAt ? 'Complete' : 'Next'}
        onPress={() => setSlot('lesson')} />
      {slots.map((id, index) => {
        const passed = progress?.passedPracticeSlotIds.includes(id);
        const unlocked = Boolean(progress?.lessonCompletedAt && (index === 0 || progress.passedPracticeSlotIds.includes(slots[index - 1])));
        return <Choice key={id} label={`Practice ${index + 1}`} selected={selectedSlot === id} disabled={!unlocked}
          detail={passed ? 'Passed' : unlocked ? 'Ready' : 'Locked'} onPress={() => setSlot(id)} />;
      })}
    </>}
    {stage === 'family' && <>
      <SetupHeading>Communication skills</SetupHeading>
      <View style={wide ? styles.setupGridWide : styles.setupGrid}>
        {COMMUNICATION_FAMILIES.map(item => <Choice key={item.id} style={wide ? styles.setupGridCell : undefined} label={item.label} icon={communicationIcons[item.icon] ?? Target} selected={item.id === family.id}
            onPress={() => { setFamily(item); setTargetId(item.targets[0].id); }} />)}
      </View>
    </>}
    {stage === 'target' && <>
      <SetupHeading>What do you want to practice?</SetupHeading>
      {family.targets.map(item => <Choice key={item.id} label={item.label} detail={item.outcome} selected={item.id === targetId}
        onPress={() => setTargetId(item.id)} />)}
    </>}
    {stage === 'category' && focused && <>
      <SetupHeading>What kind of skill?</SetupHeading>
      <Label variant="muted">Choose one family. You’ll pick the exact skill next.</Label>
      {LEARNING_TARGET_CATEGORIES.map(item => <Choice key={item.id} label={item.label} selected={item.id === category.id}
        onPress={() => { setCategory(item); setFocusedTarget(item.targets[0] ?? null); setCustomTarget(''); }} />)}
    </>}
    {stage === 'focused-target' && <>
      <SetupHeading>What do you want to do?</SetupHeading>
      {category.targets.map(item => <Choice key={item.id} label={item.label} detail={item.outcome}
        selected={item.id === focusedTarget?.id && !customTarget.trim()} onPress={() => { setFocusedTarget(item); setCustomTarget(''); }} />)}
      <Label>Something specific</Label>
      <StructuredInput accessibilityLabel="Something specific" placeholder="e.g. explain a medical symptom"
        maxLength={120} multiline value={customTarget} onChangeText={value => {
          setCustomTarget(value);
          if (value) setFocusedTarget(null);
        }} />
    </>}
    {stage === 'support' && <>
      <SetupHeading>How much support?</SetupHeading>
      <Options options={supportOptions} value={difficulty} onChange={setDifficulty} />
    </>}
    {stage === 'review' && request && <>
      <SetupHeading>{request.target.label}</SetupHeading>
      <Label variant="muted">{request.target.outcome}</Label>
      {focused ? <Label>Area · {category.label}</Label> : <>
        <Label>Language · {LANGUAGES[language].label}</Label>
        <Label>Session · {mode === 'lesson' ? 'Lesson' : 'Practice'}</Label>
      </>}
      {(path === 'skills' || preset && !preset.selection) && <Label>Support · {supportOptions.find(item => item.id === request.difficulty)?.label}</Label>}
    </>}
    <StructuredError message={setup.error} />
  </SetupStage>;
}

const communicationIcons: Record<string, LucideIcon> = {
  conversation: MessagesSquare, information: CircleHelp, repair: RefreshCcw,
  description: ScanEye, comparison: Scale, narrative: History, coordination: CalendarClock,
  negotiation: Handshake, explanation: ListTree, viewpoint: MessageCircleMore,
};

const nativeGuidedContext = new Map<string, GuidedLearningSetupContextCache>();

function readGuidedContext(key: string) {
  return Platform.OS === 'web' ? readGuidedLearningSetupCache(key) : nativeGuidedContext.get(key);
}

function writeGuidedContext(key: string, value: GuidedLearningSetupContextCache) {
  if (Platform.OS === 'web') writeGuidedLearningSetupCache(key, value);
  else nativeGuidedContext.set(key, value);
}
