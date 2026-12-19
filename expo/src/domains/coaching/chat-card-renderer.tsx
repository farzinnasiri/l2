import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ArrowRight, BookmarkCheck, Check, Square, SquareCheck } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { SessionLaunch as CardLaunch } from '@shared/coaching/session_launch';
import { Button, Card, Label, useColors } from '@/components/ui';
import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { ChatMessageCardV2, PhrasePackItem } from '@shared/vocabulary/phrase_pack';
import { NotificationOffer } from './notification-offer';

type ActivityLaunch = FunctionReturnType<typeof api.domains.learning_plan.interface.openActivity>;
type ChallengeSnapshot = { challengeKey: string; edition: number; outcome?: string; summary: string; steps: { stepKey: string; title: string }[] };
type PackItem = PhrasePackItem & { itemKey: string };
type Action = { action: 'primary' } | { action: 'dismiss' } | { action: 'save_selection'; itemKeys: string[] };

export type CardLaunchReceipt = {
  route?: string;
  launch?: CardLaunch | ActivityLaunch;
  clientRequestId?: string;
  coachSessionId?: Id<'coachSessions'>;
  generalConversationId?: Id<'chatSessions'>;
  agreementId?: Id<'planAgreements'>;
};

export type CardLaunchIntent = {
  messageId: Id<'chatMessages'>;
  receipt: CardLaunchReceipt;
  challenge?: { challengeKey: string };
};

export type CoachCardActions = {
  onCardLaunch?: (intent: CardLaunchIntent) => void;
  onCardPrompt?: (prompt: string) => void;
};

export function readCardJson<T>(value?: string): T | undefined {
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as T;
  } catch {}
}

export const roleplayChannelLabel = {
  in_person: 'In Person',
  text_messages: 'Text Messages',
  call: 'Phone Call',
} as const;

function launchLabel(launch?: CardLaunch | ActivityLaunch) {
  switch (launch?.kind) {
    case 'roleplay': return roleplayChannelLabel['channel' in launch ? launch.channel ?? 'in_person' : 'in_person'];
    case 'reading_lab': return 'Reading Lab';
    case 'news': return 'Today’s News';
    case 'life': return 'Borgo Life';
    case 'zone': return 'In the Zone';
    case 'practice': return 'Practice';
    case 'guided_learning': return 'Learn with L2';
    case 'activity': return 'Activity';
    default: return undefined;
  }
}

export function ChatCardRenderer({ card, messageId, learningProfileId, onCardLaunch, onCardPrompt, retryPrompt }: {
  card: ChatMessageCardV2;
  messageId: Id<'chatMessages'>;
  learningProfileId: Id<'learningProfiles'>;
  retryPrompt?: string;
} & CoachCardActions) {
  const colors = useColors();
  const play = useInteractionSound();
  const applyAction = useMutation(api.domains.coaching.interface.applyCardAction);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<{ cardRevision: number; resultJson: string; dismissed: boolean }>();
  const [issue, setIssue] = useState<{ revision: number; message: string; retry?: Action }>();
  const receiptAhead = receipt && receipt.cardRevision > card.cardRevision;
  const revision = receiptAhead ? receipt.cardRevision : card.cardRevision;
  const resultJson = receiptAhead ? receipt.resultJson : card.lastResultJson;
  const phase = receiptAhead ? receipt.dismissed ? 'withdrawn' : card.template === 'phrase_pack' ? 'ready' : 'applied' : card.phase;
  const active = phase === 'offered' || phase === 'ready';
  const notice = issue?.revision === revision ? issue : undefined;
  const canApply = active && !busy && (!notice || !!notice.retry);

  const challenge = card.template === 'challenge_card' ? readCardJson<ChallengeSnapshot>(card.snapshotJson) : undefined;
  const catalog = useQuery(api.domains.learning_plan.challenges_interface.listChallenges,
    challenge ? { learningProfileId } : 'skip');
  const progress = catalog?.find(item => item.challengeKey === challenge?.challengeKey);

  function launch(result: CardLaunchReceipt) {
    onCardLaunch?.({
      messageId,
      receipt: result,
      challenge: challenge && { challengeKey: challenge.challengeKey },
    });
  }

  async function apply(action: Action) {
    if (!canApply || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setIssue(undefined);
    let result;
    try {
      const itemKeys = action.action === 'save_selection' ? [...action.itemKeys].sort() : undefined;
      result = await applyAction({
        learningProfileId, messageId, expectedCardRevision: revision,
        action: action.action, itemKeys,
        submissionId: ['card', messageId, revision, action.action, ...(itemKeys ?? [])].join(':'),
      });
    } catch {
      setIssue({ revision, message: 'Couldn’t confirm this action. Try again.', retry: action });
      return;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
    if (result.status !== 'applied') {
      const message = result.status === 'stale'
        ? 'This card changed. The latest version will appear here.'
        : result.status === 'owner_changed'
          ? 'This proposal has changed. Ask L2 for an updated card.'
          : 'This action is no longer available.';
      setIssue({ revision, message });
      return;
    }
    const dismissed = action.action === 'dismiss';
    setReceipt({ ...result, dismissed });
    play('interaction.confirm');
    if (!dismissed && (card.template === 'session_launch' || card.template === 'challenge_card')) {
      const destination = readCardJson<CardLaunchReceipt>(result.resultJson);
      if (destination) launch(destination);
    }
  }

  const primary = () => void apply({ action: 'primary' });
  let subtitle = card.subtitle;
  let content;
  if (phase === 'working') {
    content = <View style={styles.status} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={colors.accent} />
      <Label variant="muted">Preparing…</Label>
    </View>;
  } else if (phase === 'withdrawn') {
    content = <Label variant="muted">{card.template === 'challenge_card' ? 'Not now' : 'Dismissed'}</Label>;
  } else if (phase === 'failed') {
    content = <>
      <Label variant="muted">L2 couldn’t prepare this card.</Label>
      {onCardPrompt && <Button label="Retry" variant="secondary"
        onPress={() => onCardPrompt(retryPrompt ?? `Please prepare this again: ${card.title}.`)} />}
    </>;
  } else switch (card.template) {
    case 'phrase_pack': {
      const snapshot = readCardJson<{ items: PackItem[] }>(card.snapshotJson);
      if (!Array.isArray(snapshot?.items) || !snapshot.items.length) break;
      const items = snapshot.items;
      const saved = new Set(readCardJson<{ savedItemKeys: string[] }>(resultJson)?.savedItemKeys);
      const allSaved = items.every(item => saved.has(item.itemKey));
      const selection = selected.filter(key => !saved.has(key));
      content = <>
        {items.map(({ itemKey, term, translation }, index) => {
          const isSaved = saved.has(itemKey);
          const checked = isSaved || selection.includes(itemKey);
          const Icon = isSaved ? BookmarkCheck : checked ? SquareCheck : Square;
          const copy = <>
            <Label variant="caption" style={styles.number}>{index + 1}.</Label>
            <View style={styles.phraseCopy}>
              <Label>{term}</Label>
              <Label variant="muted">{translation}</Label>
            </View>
            <Icon size={18} color={checked ? colors.accent : colors.muted} />
          </>;
          const style = [styles.phrase, { borderColor: colors.border }];
          return isSaved || !active ? <View key={itemKey} accessible accessibilityLabel={`${term}, ${translation}${isSaved ? ', saved to Library' : ''}`} style={style}>{copy}</View>
            : <Pressable key={itemKey} accessibilityRole="checkbox" accessibilityLabel={`${term}, ${translation}`}
              accessibilityState={{ checked, disabled: !canApply }} disabled={!canApply}
              style={({ pressed }) => [...style, { backgroundColor: pressed || checked ? colors.accentSurface : undefined }]}
              onPress={() => setSelected(current => checked ? current.filter(key => key !== itemKey) : [...current, itemKey])}>
              {copy}
            </Pressable>;
        })}
        {allSaved ? <Confirmation>Saved to Library</Confirmation> : active && <View style={styles.actions}>
          <Button label="Save selected" disabled={!canApply || !selection.length}
            onPress={() => void apply({ action: 'save_selection', itemKeys: selection })} />
          <Button label="Save all" variant="secondary" disabled={!canApply} onPress={primary} />
        </View>}
      </>;
      break;
    }
    case 'session_launch': {
      const snapshot = readCardJson<CardLaunch>(card.snapshotJson);
      const destination = readCardJson<CardLaunchReceipt>(resultJson);
      const target = destination?.launch ?? snapshot;
      const label = launchLabel(target);
      subtitle ??= target?.kind === 'practice' ? 'Recall words and phrases from your Library.'
        : target?.kind === 'life' ? 'Use Italian in a neighborhood scene.'
          : target?.kind === 'zone' ? 'A short, easy chat with L2. Stop whenever you like.' : undefined;
      content = <>
        {label && <View style={[styles.pill, { backgroundColor: colors.mutedSurface }]}><Label variant="caption">{label}</Label></View>}
        {onCardLaunch && (active || destination) && <Button icon={ArrowRight} iconAfter
          label={phase === 'applied' || destination?.coachSessionId ? 'Resume' : 'Start'}
          disabled={active && !canApply} onPress={phase === 'applied' && destination ? () => launch(destination) : primary} />}
        {phase === 'applied' && !onCardLaunch && <Confirmation>Ready to open</Confirmation>}
      </>;
      break;
    }
    case 'challenge_card': {
      const running = progress ? progress.status === 'active' : phase === 'applied';
      const ended = progress?.status === 'expired' || progress?.status === 'stopped';
      content = <>
        <Label variant="muted">{challenge?.outcome ?? challenge?.summary}</Label>
        {progress && progress.status !== 'available'
          ? <Label variant="caption">{progress.metCount} of {progress.stepCount} steps met</Label> : null}
        {progress?.status === 'completed' ? <Confirmation>Challenge completed</Confirmation>
          : running ? <>
            <Confirmation>Challenge started</Confirmation>
            {onCardLaunch && <Button label="Open today’s block" onPress={() => launch({})} />}
            {onCardLaunch && <NotificationOffer />}
          </> : active ? <View style={styles.actions}>
            <Button label="Start challenge" disabled={!canApply || !catalog} onPress={primary} />
            <Button label="Not now" variant="ghost" disabled={!canApply} onPress={() => void apply({ action: 'dismiss' })} />
          </View>
            : ended ? <Label variant="caption">{progress?.status === 'expired' ? 'Time ran out' : 'Stopped'} · start it again from Practice</Label> : null}
      </>;
      break;
    }
  }

  return <Card style={[styles.card, phase === 'withdrawn' && styles.dismissed]}>
    <View style={styles.heading}>
      <Label variant="heading">{card.title}</Label>
      {!!subtitle && <Label variant="muted" numberOfLines={card.template === 'session_launch' ? 1 : undefined}>{subtitle}</Label>}
    </View>
    {content ?? <Label variant="muted">This card is unavailable.</Label>}
    {busy && <View style={styles.status} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={colors.accent} />
      <Label variant="caption">Confirming…</Label>
    </View>}
    {notice && <View style={styles.heading} accessibilityLiveRegion="polite">
      <Label variant="muted">{notice.message}</Label>
      {notice.retry && <Button label="Retry" variant="secondary" disabled={busy} onPress={() => void apply(notice.retry!)} />}
    </View>}
  </Card>;
}

function Confirmation({ children }: { children: string }) {
  const colors = useColors();
  return <View style={[styles.status, styles.pill, { backgroundColor: colors.successSoft }]} accessibilityLiveRegion="polite">
    <Check size={14} color={colors.onSuccessSoft} />
    <Label variant="caption" color={colors.onSuccessSoft}>{children}</Label>
  </View>;
}

const styles = StyleSheet.create({
  card: { gap: 12, alignSelf: 'flex-start', width: '100%', maxWidth: 440, padding: 14 },
  dismissed: { opacity: .62 },
  heading: { gap: 3 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, alignSelf: 'flex-start' },
  phrase: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 5, paddingVertical: 7,
    flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { alignSelf: 'flex-start', fontVariant: ['tabular-nums'] },
  phraseCopy: { flex: 1, minWidth: 0 },
});
