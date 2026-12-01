import { useInteractionSound } from '@/platform/audio/interaction-sound';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { useEffect, useRef, useState } from 'react';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import {
  isCoachAllowanceExhausted,
  isCoachTurnConflict,
  runWithOneTransientRetry,
} from '@l2/domains/coaching/client/transient-action-retry';

const coach = api.domains.coaching.interface;
const sendTurn = api.domains.coaching.actions_interface.sendTurn;
type SendArgs = FunctionArgs<typeof sendTurn>;
type SentTurn = FunctionReturnType<typeof sendTurn>;
type SavedCoachMessage = FunctionReturnType<typeof coach.listTurns>[number];
export type CoachMessage = Omit<SavedCoachMessage, 'images'> & {
  images?: { id: string; url: string; fileName: string; width: number; height: number }[];
};
export type CoachSession = NonNullable<FunctionReturnType<typeof coach.get>>;

export const MAX_MESSAGE_LENGTH = 10_000;

export type TurnInput = Pick<SendArgs, 'content' | 'quickAction' | 'homeContext' | 'surface' | 'imageIds' | 'readingLabSelection'> & { clientTurnId?: string };
export type PendingTurn = TurnInput & {
  clientTurnId: string;
  coachSessionId: Id<'coachSessions'> | null;
  expectedTurnCount: number;
  previews?: readonly { id: string; name: string; uri: string; width: number; height: number }[];
  failure?: 'upload' | 'allowance' | 'session_allowance' | 'appointment' | 'conflict' | 'send';
};

export function newClientTurnId() {
  // This is a deduplication key scoped to one conversation, with no security use.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function useCoachConversation({
  learningProfileId,
  coachSessionId,
  selectSession,
  surface,
}: {
  learningProfileId: Id<'learningProfiles'>;
  coachSessionId: Id<'coachSessions'> | null;
  selectSession: (id: Id<'coachSessions'>) => void;
  surface?: SendArgs['surface'];
}) {
  const play = useInteractionSound();
  const createGeneral = useMutation(surface ? coach.createSurfaceGeneral : coach.createGeneral);
  const sendCoachTurn = useAction(sendTurn);
  const session = useQuery(coach.get, coachSessionId ? { coachSessionId, learningProfileId } : 'skip');
  const origin = surface ? 'surface' : 'chat';
  const turns = useQuery(coach.listTurns, session && session.generalConversationId && session.origin === origin
    ? { coachSessionId: session.id } : 'skip');
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [recentResult, setRecentResult] = useState<{ sessionId: Id<'coachSessions'>; result: SentTurn; previews?: PendingTurn['previews'] } | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const received = pending && turns?.some(
    (message) => message.role === 'assistant' && message.clientTurnId === pending.clientTurnId,
  );
  const visiblePending = received ? null : pending;
  const currentResult = recentResult && (!coachSessionId || recentResult.sessionId === coachSessionId) ? recentResult.result : null;
  const turnCount = Math.max(session?.turnCount ?? 0, currentResult?.turnCount ?? 0);
  const messages: CoachMessage[] = [...(turns ?? [])];
  // The action can finish ahead of the subscription. Keep the returned pair
  // visible during that interval and let the canonical list supply extra bubbles.
  if (currentResult && (turns?.at(-1)?.sequence ?? -1) <= (currentResult.assistantMessage?.sequence ?? -1)) {
    for (const message of [currentResult.userMessage, currentResult.assistantMessage]) {
      if (message && !messages.some((existing) => existing._id === message._id)) messages.push({ ...message, images: message.role === 'user' ? recentResult?.previews?.map(photo => ({
        id: photo.id, url: photo.uri, fileName: photo.name, width: photo.width, height: photo.height,
      })) : undefined });
    }
  }

  function submit(input: TurnInput, retry?: PendingTurn, attachment?: {
    previews: PendingTurn['previews'];
    prepare: () => Promise<{ imageIds: Id<'conversationImages'>[]; clientTurnId: string } | null>;
    onSent: () => void;
  }) {
    const content = input.content.trim();
    if ((!content && !attachment && !input.imageIds?.length) || content.length > MAX_MESSAGE_LENGTH || sending.current) return false;
    if (coachSessionId && !retry?.coachSessionId && (!session || session.origin !== origin || !session.generalConversationId)) return false;
    if (visiblePending && !retry) return false;
    sending.current = true;
    setBusy(true);
    let turn: PendingTurn = {
      content,
      quickAction: input.quickAction,
      homeContext: input.homeContext,
      readingLabSelection: retry?.readingLabSelection ?? input.readingLabSelection,
      surface: retry?.surface ?? input.surface ?? surface,
      previews: attachment?.previews ?? retry?.previews,
      imageIds: input.imageIds,
      coachSessionId: retry?.coachSessionId ?? coachSessionId,
      clientTurnId: retry?.clientTurnId ?? input.clientTurnId ?? newClientTurnId(),
      expectedTurnCount: retry && retry.failure !== 'conflict' ? retry.expectedTurnCount : turnCount,
    };
    setPending(turn);
    void send();
    return true;

    async function send() {
      try {
        if (attachment && !turn.imageIds?.length) {
          const prepared = await attachment.prepare();
          if (!prepared) {
            if (alive.current) {
              setPending({ ...turn, failure: 'upload' });
              play('notification.error');
            }
            return;
          }
          turn = { ...turn, imageIds: prepared.imageIds, clientTurnId: prepared.clientTurnId };
          if (alive.current) setPending(turn);
        }
        if (!turn.coachSessionId) {
          const created = await createGeneral({ learningProfileId });
          turn = { ...turn, coachSessionId: created.id, expectedTurnCount: created.turnCount };
          if (alive.current) {
            setPending(turn);
            selectSession(created.id);
          }
        }
        const result = await runWithOneTransientRetry(() => sendCoachTurn({
          coachSessionId: turn.coachSessionId!,
          clientTurnId: turn.clientTurnId,
          expectedTurnCount: turn.expectedTurnCount,
          content: turn.content,
          quickAction: turn.quickAction,
          homeContext: turn.homeContext,
          readingLabSelection: turn.readingLabSelection,
          surface: turn.surface,
          imageIds: turn.imageIds,
        }));
        if (alive.current) {
          setRecentResult({ sessionId: turn.coachSessionId!, result, previews: turn.previews });
          setPending(null);
          attachment?.onSent();
          play('notification.info');
        }
      } catch (error) {
        if (alive.current) {
          const failure = turnFailure(error);
          setPending({ ...turn, failure });
          play(failure === 'allowance' || failure === 'session_allowance' || failure === 'appointment'
            ? 'notification.warning' : 'notification.error');
        }
      } finally {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  }

  function discardFailedTurn() {
    if (visiblePending?.failure && !sending.current) setPending(null);
  }

  function reset() {
    if (sending.current) return;
    setRecentResult(null);
    setPending(null);
  }

  return { session, turns, messages, busy, pending: visiblePending, submit, discardFailedTurn, reset };
}

function turnFailure(error: unknown): NonNullable<PendingTurn['failure']> {
  const message = error instanceof Error ? error.message : String(error);
  if (/COACH_SESSION_BUDGET_EXHAUSTED/.test(message)) return 'session_allowance';
  if (/COACH_CAPABILITY_UNAVAILABLE|COACH_SCHEDULE_REQUIRED/.test(message)) return 'appointment';
  if (isCoachAllowanceExhausted(error)) return 'allowance';
  if (isCoachTurnConflict(error)) return 'conflict';
  return 'send';
}
