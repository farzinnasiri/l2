import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Bell, BellCheck, Images, MessagesSquare, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { SceneDescriptionComplexity, SceneDescriptionDifficulty } from '@shared/scene-description/model';
import type { SceneDescriptionLength } from '@shared/scene-description/policy';
import { Button } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { enablePush, pushAvailable } from '@/platform/notifications/push';
import { localValue } from '@/platform/storage/local-value';
import { difficultyChoices, PracticeCreation, PracticeProposal, ProposalChooser, ProposalSetting, proposalStyles } from './practice/proposal';
import { SceneIllustration } from './scene-illustration';
import type { CoachProfile, SessionPreset } from './structured-model';
import { useStructuredOperation } from './structured-session-state';
import { styles, supportOptions } from './structured-ui';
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

export function SceneProposal({ profile, preset, activityId, allowed, busy, error, clearError, onCreate }: {
  profile: CoachProfile; preset?: Preset; activityId?: Id<'masteryMissions'>; allowed: boolean; busy: boolean;
  error: string | null; clearError: () => void; onCreate: (proposal: Proposal) => void;
}) {
  const { height } = useWindowDimensions();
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
  const topic = topicChoice || subjects?.[0]?.topic || '';
  const subject = subjects?.find(item => item.topic === topic);
  const title = subject?.label ?? (learningActivityId ? 'Today’s scene' : 'Your scene');
  const support = difficultyChoices(profile.proficiencyLevel);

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

  return <PracticeProposal stage="scene-proposal" art={topic ? <SceneIllustration topic={topic} compact={height < 720} /> : undefined}
    title={title} description={topic ? `${topic}${/[.!?…]$/u.test(topic) ? '' : '.'} Describe what you notice.` : undefined}
    loading={topic ? undefined : 'Finding a scene for you…'}
    focus={focus ? { label: focus, onRemove: busy ? undefined : () => setFocus(undefined) } : undefined}
    settings={<>
      <ProposalSetting label="Difficulty" icon={SlidersHorizontal} options={support} value={difficulty} fixed={!!learningActivityId} disabled={busy} onChange={setDifficulty} />
      <ProposalSetting label="Length" icon={MessagesSquare} options={lengthOptions} value={length} disabled={busy} onChange={setLength} />
      <ProposalSetting label="Picture detail" icon={Images} options={complexityOptions} value={complexity} fixed={!!learningActivityId} disabled={busy} onChange={setComplexity} />
    </>}
    error={error}
    primary={{ label: busy ? 'Starting your scene…' : error ? 'Try again' : 'Create scene', disabled: !allowed || busy || !topic, onPress: create }}
    surprise={learningActivityId ? undefined : { disabled: busy || !subjects, onPress: surprise }}
    choose={learningActivityId ? undefined : { disabled: busy, onPress: () => setEditing(true) }}>
    <ProposalChooser open={editing} title="Choose your scene" placeholder="A family making dinner together…"
      initial={subject ? '' : topic} onUse={selectTopic} onClose={() => setEditing(false)}
      groups={[{ choices: subjects?.map(item => ({ id: item.topic, label: item.label, selected: item.topic === topic, onPress: () => selectTopic(item.topic) })) ?? [] }]} />
  </PracticeProposal>;
}

export function SceneCreation({ scene, onHome, onEdit }: { scene: Scene; onHome: () => void; onEdit: () => void }) {
  const { width, height } = useWindowDimensions();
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

  return <View style={[styles.fill, Platform.OS === 'web' && (width >= 640 ? styles.threadHeadWide : styles.threadHeadCompact)]}>
    <PracticeCreation stage="scene-progress" art={<SceneIllustration topic={request.topic ?? ''} compact={height < 720} />}
      title={request.title ?? 'Your scene'} description={request.topic ? `${request.topic}${/[.!?…]$/u.test(request.topic) ? '' : '.'} Describe what you notice.` : undefined}
      detail={`${difficulty} · ${length}`}
      failure={failed ? { heading: scene.error === 'planning' ? 'We couldn’t plan the scene.' : 'We couldn’t draw the picture.',
        body: 'Your choices are saved. Try again or change your idea.' } : undefined}
      stages={stages} status={status} note="You can leave now. Your scene will be in Today and History." error={operation.error}
      actions={<>
        {failed && <>
          <Button label={operation.busy ? 'Starting again…' : 'Try again'} disabled={operation.busy} onPress={retry} style={proposalStyles.primary} />
          <Button label="Edit scene" variant="secondary" disabled={operation.busy} onPress={onEdit} />
        </>}
        <Button label="Back to Today" variant={failed ? 'ghost' : 'secondary'} onPress={onHome} />
      </>}>
      {pushAvailable && <Button icon={alert ? BellCheck : Bell} label={alert ? 'We’ll notify you · Turn off' : 'Notify me when it’s ready'}
        disabled={operation.busy} variant="ghost" style={proposalStyles.quiet} onPress={toggleAlert} />}
    </PracticeCreation>
  </View>;
}
