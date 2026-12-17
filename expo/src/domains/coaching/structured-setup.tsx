import { useAction, useMutation, useQuery } from 'convex/react';
import { BookOpen, CalendarClock, CircleHelp, Handshake, History, ListTree, MessageCircleMore, MessageSquareText, MessagesSquare, Phone, RefreshCcw, Scale, ScanEye, SlidersHorizontal, Target, Users, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import { readGuidedLearningSetupCache, writeGuidedLearningSetupCache, type GuidedLearningSetupContextCache } from '@/domains/guided-learning/setup-context-cache';
import { Label } from '@/components/ui';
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
import { difficultyChoices, PracticeProposal, ProposalArt, ProposalChooser, ProposalSetting } from './practice/proposal';
import { SceneProposal } from './scene-creation';
import { newClientTurnId } from './use-coach-conversation';
import { startAllowed, structuredError, type ActivityEntry, type Availability, type CoachProfile, type SessionPreset, type TextMode } from './structured-model';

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
  { id: 'auto', label: 'L2 chooses' },
  { id: 'one', label: 'One person' },
  { id: 'multi', label: 'A few people' },
  { id: 'moving', label: 'A moving scene' },
] as const;
const pressure = { simple: 'gentle', adaptive: 'realistic', challenge: 'chaotic' } as const;

const channelOptions = [
  { id: 'in_person', label: 'In person' },
  { id: 'text_messages', label: 'Practice Text' },
  { id: 'call', label: 'Practice Call' },
] as const;
const channelIcons: Record<RoleplayChannel, LucideIcon> = { in_person: Users, text_messages: MessageSquareText, call: Phone };

type RoleplayMoment = { kind: 'scene'; bucket: (typeof roleplaySituations)[number]; scene: (typeof roleplaySituations)[number]['scenes'][number] }
  | { kind: 'custom'; text: string }
  | { kind: 'skill'; target: LearningTarget };

function randomMoment(current?: RoleplayMoment): RoleplayMoment {
  const all = roleplaySituations.flatMap(bucket => bucket.scenes.map(scene => ({ kind: 'scene' as const, bucket, scene })));
  const options = all.filter(item => current?.kind !== 'scene' || item.scene.id !== current.scene.id);
  return options[Math.floor(Math.random() * options.length)] ?? all[0];
}

/** Roleplay starts like every practice: one suggested moment, a few settings, Start. */
function RoleplaySetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const preset: (Extract<SessionPreset, { kind: 'roleplay' }> & {
    channel?: RoleplayChannel;
    exerciseRef?: RoleplayExerciseRef;
    briefGoals?: string[];
  }) | undefined = launch?.kind === 'roleplay' ? launch : undefined;
  const setup = useLaunch(props);
  const generate = useAction(api.domains.roleplay.actions_interface.generateScenario);
  const start = useMutation(api.domains.roleplay.interface.start);
  const handoffTarget = props.preset?.kind === 'roleplay' && props.preset.editableSkill ? props.preset.learningFocus : undefined;
  const prescribed = Boolean(preset && !handoffTarget);
  const [moment, setMoment] = useState<RoleplayMoment>(() => handoffTarget ? { kind: 'skill', target: handoffTarget }
    : preset?.situation ? { kind: 'custom', text: preset.situation }
    : preset?.learningFocus ? { kind: 'skill', target: preset.learningFocus } : randomMoment());
  const [difficulty, setDifficulty] = useState<RoleplayDifficulty>(preset?.difficulty ?? 'adaptive');
  const [selectedChannel, setChannel] = useState<RoleplayChannel>();
  const channel = selectedChannel ?? preset?.channel ?? (moment.kind === 'scene' ? moment.scene.channel : undefined) ?? 'in_person';
  const [cast, setCast] = useState<RoleplayCastMode | 'auto'>(preset?.castMode ?? 'auto');
  const [automaticCast] = useState(() => castOptions[1 + Math.floor(Math.random() * 3)].id as RoleplayCastMode);
  const [choosing, setChoosing] = useState(false);
  const presetFocus = prescribed && props.preset?.kind === 'roleplay' ? props.preset.learningFocus : undefined;
  const focus = presetFocus ?? (moment.kind === 'skill' ? moment.target : undefined);
  const title = moment.kind === 'scene' ? moment.scene.title : moment.kind === 'skill' ? moment.target.label
    : presetFocus?.label ?? (prescribed ? 'Your roleplay' : 'Your situation');
  const description = moment.kind === 'scene' ? moment.scene.seed : moment.kind === 'skill'
    ? `${moment.target.outcome} L2 builds a real moment where you need it.` : moment.text;

  function pick(next: RoleplayMoment) {
    setMoment(next);
    setChannel(undefined);
    setChoosing(false);
    setup.clearError();
  }

  function launchRoleplay() {
    const situation = moment.kind === 'custom' ? moment.text : moment.kind === 'scene' ? moment.scene.seed
      : `Create a realistic situation where the participant needs to ${moment.target.outcome.toLowerCase()}`;
    const request = {
      situation,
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

  const startLabel = channel === 'call' ? 'Prepare call' : channel === 'text_messages' ? 'Open conversation' : 'Start roleplay';
  return <PracticeProposal stage="roleplay-proposal" art={<ProposalArt icon={channelIcons[channel]} />}
    title={title} description={description}
    focus={moment.kind === 'skill' && !prescribed ? { label: moment.target.label, onRemove: setup.busy ? undefined : () => pick(randomMoment()) } : undefined}
    settings={<>
      <ProposalSetting label="Channel" icon={channelIcons[channel]} options={channelOptions} value={channel} disabled={setup.busy} onChange={setChannel} />
      <ProposalSetting label="Difficulty" icon={SlidersHorizontal} options={difficultyChoices(props.profile.proficiencyLevel)} value={difficulty}
        fixed={prescribed} disabled={setup.busy} onChange={setDifficulty} />
      {channel === 'in_person' && <ProposalSetting label="People" icon={Users} options={castOptions} value={cast} disabled={setup.busy} onChange={setCast} />}
    </>}
    error={setup.error}
    primary={{ label: setup.busy ? 'Building your moment…' : setup.error ? 'Try again' : startLabel, disabled: setup.busy || !setup.allowed, onPress: launchRoleplay }}
    surprise={prescribed ? undefined : { disabled: setup.busy, onPress: () => pick(randomMoment(moment)) }}
    choose={prescribed ? undefined : { disabled: setup.busy, onPress: () => setChoosing(true) }}>
    <ProposalChooser open={choosing} title="Choose your moment" inputLabel="Your own situation" placeholder="Write your own situation…"
      initial={moment.kind === 'custom' ? moment.text : ''} onUse={text => pick({ kind: 'custom', text })} onClose={() => setChoosing(false)}
      groups={[
        ...roleplaySituations.map(bucket => ({ heading: bucket.label, choices: bucket.scenes.map(scene => ({
          id: `${bucket.id}:${scene.id}`, label: scene.title, detail: scene.seed,
          selected: moment.kind === 'scene' && moment.scene.id === scene.id, onPress: () => pick({ kind: 'scene', bucket, scene }),
        })) })),
        ...LEARNING_TARGET_CATEGORIES.map(category => ({ heading: `Practise a skill · ${category.label}`, choices: category.targets.map(target => ({
          id: `${category.id}:${target.id}`, label: target.label, detail: target.outcome,
          selected: moment.kind === 'skill' && moment.target.id === target.id, onPress: () => pick({ kind: 'skill', target }),
        })) })),
      ]} />
  </PracticeProposal>;
}

function SceneSetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const setup = useLaunch(props);
  const generate = useAction(api.domains.scene_description.actions_interface.generate);
  return <SceneProposal profile={props.profile} preset={launch?.kind === 'scene_description' ? launch : undefined}
    activityId={props.activity?.id} busy={setup.busy} error={setup.error} allowed={setup.allowed} clearError={setup.clearError}
    onCreate={request => void setup.launch(JSON.stringify(request), async (coachSessionId, clientRequestId) => {
      const created = await generate({ ...request, coachSessionId, clientRequestId, background: true });
      if (!created) throw new Error('Scene is unavailable.');
      return created.coachSessionId;
    })} />;
}

type GuidedChoice = { kind: 'skill'; familyId: string; targetId: string }
  | { kind: 'chapter'; chapterId: string; slot: string | null }
  | { kind: 'target'; target: LearningTarget };

function randomSkill(current?: GuidedChoice): GuidedChoice {
  const all = COMMUNICATION_FAMILIES.flatMap(family => family.targets.map(target => ({ kind: 'skill' as const, familyId: family.id, targetId: target.id })));
  const options = all.filter(item => current?.kind !== 'skill' || item.targetId !== current.targetId || item.familyId !== current.familyId);
  return options[Math.floor(Math.random() * options.length)] ?? all[0];
}

/** Learn with L2 starts like every practice: one suggested skill or chapter, a few settings, Start. */
function GuidedSetup(props: SetupProps) {
  const launch = props.preset ?? props.activity?.launch;
  const preset = launch?.kind === 'guided_learning' ? launch : undefined;
  const setup = useLaunch(props);
  const start = useAction(api.domains.guided_learning.actions_interface.start);
  const prescribed = Boolean(preset?.selection);
  const [choice, setChoice] = useState<GuidedChoice>(() => preset && !preset.selection ? { kind: 'target', target: preset.target } : randomSkill());
  const [choosing, setChoosing] = useState(false);
  const [parent, setParent] = useState<Id<'coachSessions'> | null>(null);
  const liveContext = useQuery(api.domains.guided_learning.interface.getSetupContext, parent ? { coachSessionId: parent } : 'skip');
  const cacheKey = props.profile.learningProfileId;
  const [cached, setCached] = useState(() => ({ key: cacheKey, value: readGuidedContext(cacheKey) }));
  useEffect(() => {
    if (liveContext) writeGuidedContext(cacheKey, liveContext);
    setCached({ key: cacheKey, value: liveContext ?? readGuidedContext(cacheKey) });
  }, [cacheKey, liveContext]);
  const context = liveContext ?? (cached.key === cacheKey ? cached.value : undefined);
  const level = learningContentLevel(context?.proficiencyLevel ?? props.profile.proficiencyLevel ?? 1);
  const language = context?.languageCode ?? props.profile.learningLanguage;
  const [difficulty, setDifficulty] = useState<GuidedLearningDifficulty>(preset?.difficulty ?? 'adaptive');
  const chapterProgress = context?.progress ?? [];
  const family = choice.kind === 'skill' ? COMMUNICATION_FAMILIES.find(item => item.id === choice.familyId) ?? COMMUNICATION_FAMILIES[0] : undefined;
  const communication = choice.kind === 'skill' && family ? family.targets.find(item => item.id === choice.targetId) ?? family.targets[0] : undefined;
  const chapter = choice.kind === 'chapter' ? LANGUAGE_ESSENTIAL_INDEX.find(item => item.id === choice.chapterId) : undefined;
  const progress = chapterProgress.find(item => item.topicId === chapter?.id);
  const slots = chapter ? Array.from({ length: chapter.practiceCount }, (_, index) => `${chapter.id}.practice-${index + 1}`) : [];
  const slot = choice.kind === 'chapter' ? choice.slot : null;
  const lesson = slot === 'lesson' || !slot && !progress?.lessonCompletedAt;
  const nextSlot = slots.find(id => !progress?.passedPracticeSlotIds.includes(id));
  const selectedSlot = !lesson ? slot ?? nextSlot ?? null : null;
  const topicId = family && communication ? `${language}.communication.${family.id}.${communication.id}.l${level}` : '';

  const request: { target: LearningTarget; selection?: GuidedLearningSelectionInput; difficulty: GuidedLearningDifficulty } | undefined =
    prescribed && preset ? { target: preset.target, selection: preset.selection, difficulty: preset.difficulty }
      : choice.kind === 'target' ? { target: choice.target, difficulty }
      : family && communication ? {
        target: { id: topicId, categoryId: family.id, label: communication.label, outcome: communication.outcome, strategy: 'communication' },
        selection: { mode: 'practice', topicId, practiceSlotId: null, familyId: family.id, targetId: communication.id },
        difficulty,
      } : chapter ? {
        target: { id: chapter.id, categoryId: 'language_essentials', label: chapter.title, outcome: chapter.outcome, strategy: 'systems' },
        selection: { mode: lesson ? 'lesson' : 'practice', topicId: chapter.id, practiceSlotId: selectedSlot },
        difficulty: 'adaptive',
      } : undefined;
  const mode = request?.selection?.mode ?? 'practice';
  const essentials = prescribed ? preset?.target.categoryId === 'language_essentials' : choice.kind === 'chapter';

  function pick(next: GuidedChoice) {
    setChoice(next);
    setChoosing(false);
    setup.clearError();
  }

  function openChooser() {
    setChoosing(true);
    // Chapter progress lives with the learner's sessions; fetch it once, the list shows without it meanwhile.
    if (!parent) void setup.run(async () => { setParent(await setup.ensureParent()); }, 'Couldn’t get your chapter progress.');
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

  const sessionOptions = chapter ? [
    { id: 'lesson', label: progress?.lessonCompletedAt ? 'Lesson · done' : 'Lesson' },
    ...slots.map((id, index) => {
      const passed = progress?.passedPracticeSlotIds.includes(id);
      const unlocked = Boolean(progress?.lessonCompletedAt && (index === 0 || progress.passedPracticeSlotIds.includes(slots[index - 1])));
      return { id, label: `Practice ${index + 1}${passed ? ' · passed' : unlocked ? '' : ' · locked'}`, disabled: !unlocked };
    }),
  ] : [];
  const levels = PROFICIENCY_LEVELS.filter(item => item.id > 0 && item.id <= level);
  const Icon = essentials ? BookOpen : family ? communicationIcons[family.icon] ?? Target : Target;

  return <PracticeProposal stage="guided-proposal" art={<ProposalArt icon={Icon} />}
    title={request?.target.label ?? 'Learn with L2'} description={request?.target.outcome}
    settings={<>
      <ProposalSetting label="Area" icon={essentials ? BookOpen : Target} fixed value="kind"
        options={[{ id: 'kind', label: essentials ? `${LANGUAGES[language].label} essentials` : family?.label ?? 'A skill you need' }]} onChange={() => {}} />
      {chapter && !prescribed ? <ProposalSetting label="Session" icon={ListTree} options={sessionOptions} value={lesson ? 'lesson' : selectedSlot ?? 'lesson'}
        disabled={setup.busy} onChange={id => pick({ kind: 'chapter', chapterId: chapter.id, slot: id })} />
        : essentials && <ProposalSetting label="Session" icon={ListTree} fixed value={mode} options={[{ id: mode, label: mode === 'lesson' ? 'Lesson' : 'Practice' }]} onChange={() => {}} />}
      {!essentials && <ProposalSetting label="Difficulty" icon={SlidersHorizontal} options={difficultyChoices(props.profile.proficiencyLevel)}
        value={request?.difficulty ?? difficulty} fixed={prescribed} disabled={setup.busy} onChange={setDifficulty} />}
    </>}
    error={setup.error}
    primary={{ label: setup.busy && !choosing ? 'Starting…' : setup.error ? 'Try again' : mode === 'lesson' ? 'Start lesson' : 'Start practice',
      disabled: !request || !setup.allowed || setup.busy, onPress: startLearning }}
    surprise={prescribed ? undefined : { disabled: setup.busy, onPress: () => pick(randomSkill(choice)) }}
    choose={prescribed ? undefined : { disabled: setup.busy && !choosing, onPress: openChooser }}>
    <ProposalChooser open={choosing} title="Choose what to learn" inputLabel="Something specific" placeholder="e.g. explain a medical symptom"
      initial={choice.kind === 'target' && choice.target.id === 'custom' ? choice.target.label : ''}
      onUse={text => pick({ kind: 'target', target: customLearningTarget(text) })} onClose={() => setChoosing(false)}
      groups={[
        ...COMMUNICATION_FAMILIES.map(item => ({ heading: item.label, choices: item.targets.map(target => ({
          id: `${item.id}:${target.id}`, label: target.label, detail: target.outcome,
          selected: choice.kind === 'skill' && choice.familyId === item.id && choice.targetId === target.id,
          onPress: () => pick({ kind: 'skill', familyId: item.id, targetId: target.id }),
        })) })),
        ...levels.map(item => ({ heading: `${LANGUAGES[language].label} essentials · ${item.title}`, choices: LANGUAGE_ESSENTIAL_INDEX
          .filter(entry => entry.languageCode === language && entry.levelId === item.id).map(entry => {
            const saved = chapterProgress.find(progressEntry => progressEntry.topicId === entry.id);
            const needsAudio = guidedLearningTopicRequiresAudio(entry.id);
            const count = saved?.passedPracticeSlotIds.length ?? 0;
            return { id: entry.id, label: entry.title, disabled: needsAudio, selected: choice.kind === 'chapter' && choice.chapterId === entry.id,
              detail: needsAudio ? 'Listening and speaking support coming later' : !saved?.lessonCompletedAt ? `Lesson + ${entry.practiceCount} practices`
                : count >= entry.practiceCount ? 'Complete' : `${count} of ${entry.practiceCount} practices`,
              onPress: () => pick({ kind: 'chapter', chapterId: entry.id, slot: null }) };
          }) })),
      ]} />
  </PracticeProposal>;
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
