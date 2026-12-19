import { useAction, useMutation, useQuery } from 'convex/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import type { FunctionArgs } from 'convex/server';
import { Button, Label } from '@/components/ui';
import { runWithOneTransientRetry } from '@/domains/coaching/transient-action-retry';
import { roleplayChannelLabel } from './chat-card-renderer';
import { structuredError } from './structured-model';
import { StructuredError, StructuredPage } from './structured-ui';
import { newClientTurnId } from './use-coach-conversation';

const generateRoleplay = api.domains.roleplay.actions_interface.generateScenario;
export type RoleplaySetupRequest = Omit<FunctionArgs<typeof generateRoleplay>, 'coachSessionId' | 'clientRequestId'>;
export type CardSessionLaunch = {
  messageId?: Id<'chatMessages'>;
  clientRequestId?: string;
} & (
  | { kind: 'roleplay'; title: string; parentId?: Id<'coachSessions'>; request: RoleplaySetupRequest }
  | { kind: 'news'; region: string; topic?: string }
);

export function CardSessionSetup({ launch, learningProfileId, allowed, onOpen, onClose }: {
  launch: CardSessionLaunch;
  learningProfileId: Id<'learningProfiles'>;
  allowed?: boolean;
  onOpen: (id: Id<'coachSessions'>) => void;
  onClose: () => void;
}) {
  const create = useMutation(api.domains.coaching.interface.createGeneral);
  const generate = useAction(generateRoleplay);
  const start = useMutation(api.domains.roleplay.interface.start);
  const news = useAction(api.domains.reading.lab_actions_interface.generate);
  const parent = useRef<Awaited<ReturnType<typeof create>>>(null);
  const requestId = useRef<string | undefined>(launch.clientRequestId);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const [pendingNews, setPendingNews] = useState<Id<'chatSessions'>>();
  const reading = useQuery(api.domains.reading.lab_interface.getForConversation,
    pendingNews ? { generalConversationId: pendingNews } : 'skip');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const finishNews = useEffectEvent((readingResult: NonNullable<typeof reading>) => {
    if (readingResult.status === 'failed') {
      requestId.current = undefined;
      setPendingNews(undefined);
      setError('Couldn’t prepare today’s news. Try again.');
    } else if (readingResult.status === 'ready' && readingResult.coachSessionId) {
      onOpen(readingResult.coachSessionId);
    }
  });
  useEffect(() => {
    if (reading) finishNews(reading);
  }, [reading]);

  async function open() {
    if (!allowed || pendingNews || inFlight.current) return;
    inFlight.current = true;
    setWorking(true);
    setError(undefined);
    const clientRequestId = requestId.current ??= newClientTurnId();
    try {
      if (launch.kind === 'roleplay') {
        const coachSessionId = launch.parentId ?? (parent.current ??= await create({ learningProfileId })).id;
        if (!mounted.current) return;
        const result = await runWithOneTransientRetry(() => generate({ ...launch.request, coachSessionId, clientRequestId }));
        if (!result?.coachSessionId || !['ready', 'active', 'completed'].includes(result.status)) throw new Error('Roleplay is unavailable');
        if (result.status === 'ready' && launch.request.channel !== 'call') await start({ roleplaySessionId: result._id });
        if (mounted.current) onOpen(result.coachSessionId);
      } else {
        const sessionSeparateFromSourceChat = parent.current ??= await create({ learningProfileId });
        if (!mounted.current) return;
        const generalConversationId = sessionSeparateFromSourceChat.generalConversationId;
        if (!generalConversationId) throw new Error('Reading Lab requires a conversation');
        const result = await runWithOneTransientRetry(() => news({
          generalConversationId, clientRequestId, topicSource: 'news', newsRegion: launch.region, topic: launch.topic,
          format: 'article', length: 'short', difficulty: 'adaptive',
        }));
        if (result?.status === 'failed') requestId.current = undefined;
        if (!result || result.status === 'failed') throw new Error('Reading Lab is unavailable');
        if (!mounted.current) return;
        if (result.status === 'ready') onOpen(result.coachSessionId ?? sessionSeparateFromSourceChat.id);
        else setPendingNews(generalConversationId);
      }
    } catch (reason) {
      if (mounted.current) setError(structuredError(reason,
        launch.kind === 'news' ? 'Couldn’t prepare today’s news. Try again.' : 'Couldn’t prepare this roleplay. Try again.'));
    } finally {
      inFlight.current = false;
      if (mounted.current) setWorking(false);
    }
  }

  const busy = working || !!pendingNews;
  const channel = launch.kind === 'roleplay' ? launch.request.channel ?? 'in_person' : null;
  return <StructuredPage setup>
    <Label variant="title">{launch.kind === 'roleplay' ? launch.title : 'Today’s News'}</Label>
    {launch.kind === 'roleplay' && channel && <>
      {launch.title !== roleplayChannelLabel[channel] && <Label variant="caption">{roleplayChannelLabel[channel]}</Label>}
      <Label variant="muted">{launch.request.situation}</Label>
    </>}
    {launch.kind === 'news' && <>
      <Label variant="caption">{launch.region}</Label>
      <Label variant="muted">{launch.topic ?? 'Top stories'}</Label>
    </>}
    {!!error && <StructuredError message={error} />}
    {allowed === false && <Label variant="muted">
      This activity is unavailable right now.
    </Label>}
    <View style={styles.actions}>
      <Button label={busy ? 'Preparing…' : error ? 'Retry' : launch.kind === 'news' ? 'Create reading' : 'Start roleplay'}
        disabled={busy || !allowed} onPress={() => void open()} />
      <Button label="Back" variant="ghost" onPress={onClose} />
    </View>
  </StructuredPage>;
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
