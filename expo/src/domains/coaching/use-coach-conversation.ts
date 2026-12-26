import { useInteractionSound } from '@/platform/audio/interaction-sound';
import type { TranslatedLine } from '@shared/coaching/reply_lines';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import { useEffect, useRef, useState } from 'react';
import { localValue } from '@/platform/storage/local-value';
import { api } from '@backend/_generated/api';
import type { Id } from '@backend/_generated/dataModel';
import {
  isCoachAllowanceExhausted,
  isCoachTurnConflict,
  runWithOneTransientRetry,
} from '@/domains/coaching/transient-action-retry';

const coach = api.domains.coaching.interface;
const sendTurn = api.domains.coaching.actions_interface.sendTurn;
type SendArgs = FunctionArgs<typeof sendTurn>;
type SentTurn = FunctionReturnType<typeof sendTurn>;
type SavedCoachMessage = FunctionReturnType<typeof coach.listTurns>[number];
export type CoachMessage = Omit<SavedCoachMessage, 'images' | 'planChange'> & {
  images?: { id: string; url: string; fileName: string; width: number; height: number }[];
  planChange?: SavedCoachMessage['planChange'];
  lines?: TranslatedLine[];
};
export type CoachSession = NonNullable<FunctionReturnType<typeof coach.get>>;

export const MAX_MESSAGE_LENGTH = 10_000;

export type TurnInput = Pick<SendArgs, 'content' | 'quickAction' | 'homeContext' | 'surface' | 'imageIds' | 'readingLabSelection'> & { clientTurnId?: string };
export type PendingTurn = TurnInput & {
  clientTurnId: string;
  coachSessionId: Id<'coachSessions'> | null;
  expectedTurnCount: number;
  previews?: readonly { id: string; name: string; uri: string; width: number; height: number }[];
  failure?: 'upload' | 'allowance' | 'session_allowance' | 'unavailable' | 'conflict' | 'send';
  restoredSentAt?: number;
};

const IN_FLIGHT_TURN_GIVE_UP_MS = 150_000;
const inFlightTurnKey = (coachSessionId: Id<'coachSessions'>) => `l2:in-flight-turn:${coachSessionId}`;

function rememberInFlightTurn(turn: PendingTurn) {
  if (!turn.coachSessionId) return;
  const saved = { ...turn, previews: undefined, failure: undefined, restoredSentAt: undefined };
  try { localValue.set(inFlightTurnKey(turn.coachSessionId), JSON.stringify({ turn: saved, sentAt: Date.now() })); } catch {}
}

function forgetInFlightTurn(turn: Pick<PendingTurn, 'coachSessionId' | 'clientTurnId'>) {
  if (!turn.coachSessionId) return;
  if (inFlightTurnSurvivingReload(turn.coachSessionId)?.turn.clientTurnId !== turn.clientTurnId) return;
  try { localValue.remove(inFlightTurnKey(turn.coachSessionId)); } catch {}
}

function inFlightTurnSurvivingReload(coachSessionId: Id<'coachSessions'>) {
  try {
    const saved = localValue.get(inFlightTurnKey(coachSessionId));
    if (!saved) return null;
    const { turn, sentAt } = JSON.parse(saved) as { turn: PendingTurn; sentAt: number };
    return turn.coachSessionId === coachSessionId ? { turn, sentAt } : null;
  } catch {
    return null;
  }
}

const UNSTARTED_TURN_KEEP_MS = 86_400_000;
const unstartedTurnKey = (learningProfileId: Id<'learningProfiles'>, origin: string) => `l2:unstarted-turn:${learningProfileId}:${origin}`;

function rememberUnstartedTurn(key: string, content: string) {
  try { localValue.set(key, JSON.stringify({ content, savedAt: Date.now() })); } catch {}
}

function forgetUnstartedTurn(key: string) {
  try { localValue.remove(key); } catch {}
}

export function takeUnstartedTurnText(key: string, now = Date.now()) {
  try {
    const saved = localValue.get(key);
    if (!saved) return null;
    localValue.remove(key);
    const { content, savedAt } = JSON.parse(saved) as { content?: unknown; savedAt?: unknown };
    return typeof content === 'string' && content.trim() && typeof savedAt === 'number' && now - savedAt < UNSTARTED_TURN_KEEP_MS
      ? content : null;
  } catch {
    return null;
  }
}

export function newClientTurnId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function useCoachConversation({
  learningProfileId,
  coachSessionId,
  selectSession,
  surface,
  continueSession,
}: {
  learningProfileId: Id<'learningProfiles'>;
  coachSessionId: Id<'coachSessions'> | null;
  selectSession: (id: Id<'coachSessions'>) => void;
  surface?: SendArgs['surface'];
  continueSession?: { coachSessionId: Id<'coachSessions'>; turnCount: number } | null;
}) {
  const play = useInteractionSound();
  const createGeneral = useMutation(surface ? coach.createSurfaceGeneral : coach.createGeneral);
  const sendCoachTurn = useAction(sendTurn);
  const session = useQuery(coach.get, coachSessionId ? { coachSessionId, learningProfileId } : 'skip');
  const origin = surface ? 'surface' : 'chat';
  const turns = useQuery(coach.listTurns, session && session.generalConversationId && session.origin === origin
    ? { coachSessionId: session.id } : 'skip');
  const unstartedKey = unstartedTurnKey(learningProfileId, origin);
  const [recoveredDraft] = useState(() => coachSessionId ? null : takeUnstartedTurnText(unstartedKey));
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [recentResult, setRecentResult] = useState<{ sessionId: Id<'coachSessions'>; result: SentTurn; previews?: PendingTurn['previews'] } | null>(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const alive = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const restoreCheckedFor = useRef<Id<'coachSessions'> | null>(null);
  useEffect(() => {
    if (!coachSessionId || turns === undefined || sending.current || restoreCheckedFor.current === coachSessionId) return;
    restoreCheckedFor.current = coachSessionId;
    const restored = inFlightTurnSurvivingReload(coachSessionId);
    if (!restored) return;
    if (turns.some((message) => message.role === 'assistant' && message.clientTurnId === restored.turn.clientTurnId)) {
      forgetInFlightTurn(restored.turn);
      return;
    }
    const givenUp = Date.now() >= restored.sentAt + IN_FLIGHT_TURN_GIVE_UP_MS;
    setPending({ ...restored.turn, restoredSentAt: restored.sentAt, ...(givenUp ? { failure: 'send' as const } : {}) });
  }, [coachSessionId, turns]);

  const restoredWaitingSince = pending && !pending.failure ? pending.restoredSentAt : undefined;
  const restoredTurnId = pending?.clientTurnId;
  useEffect(() => {
    if (restoredWaitingSince === undefined) return;
    const timer = setTimeout(() => {
      setPending((current) => current && current.clientTurnId === restoredTurnId && !sending.current
        ? { ...current, failure: 'send' } : current);
    }, restoredWaitingSince + IN_FLIGHT_TURN_GIVE_UP_MS - Date.now());
    return () => clearTimeout(timer);
  }, [restoredWaitingSince, restoredTurnId]);

  const received = pending && turns?.some(
    (message) => message.role === 'assistant' && message.clientTurnId === pending.clientTurnId,
  );
  const visiblePending = received ? null : pending;
  const receivedSessionId = received ? pending.coachSessionId : null;
  const receivedTurnId = received ? pending.clientTurnId : null;
  useEffect(() => {
    if (receivedTurnId) forgetInFlightTurn({ coachSessionId: receivedSessionId, clientTurnId: receivedTurnId });
  }, [receivedSessionId, receivedTurnId]);
  const currentResult = recentResult && (!coachSessionId || recentResult.sessionId === coachSessionId) ? recentResult.result : null;
  const turnCount = Math.max(session?.turnCount ?? 0, currentResult?.turnCount ?? 0);
  const messages: CoachMessage[] = [...(turns ?? [])];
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
      coachSessionId: retry?.coachSessionId ?? coachSessionId ?? continueSession?.coachSessionId ?? null,
      clientTurnId: retry?.clientTurnId ?? input.clientTurnId ?? newClientTurnId(),
      expectedTurnCount: retry && retry.failure !== 'conflict' ? retry.expectedTurnCount
        : !coachSessionId && continueSession ? continueSession.turnCount : turnCount,
    };
    setPending(turn);
    if (!retry && !coachSessionId && continueSession) selectSession(continueSession.coachSessionId);
    const unstarted = !turn.coachSessionId || (!!attachment && !turn.imageIds?.length);
    if (unstarted && content) rememberUnstartedTurn(unstartedKey, content);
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
        rememberInFlightTurn(turn);
        if (unstarted) forgetUnstartedTurn(unstartedKey);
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
        if (unstarted) forgetUnstartedTurn(unstartedKey);
        if (alive.current) {
          const failure = turnFailure(error);
          setPending({ ...turn, failure });
          play(failure === 'allowance' || failure === 'session_allowance' || failure === 'unavailable'
            ? 'notification.warning' : 'notification.error');
        }
      } finally {
        forgetInFlightTurn(turn);
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  }

  function discardFailedTurn() {
    if (!visiblePending?.failure || sending.current) return;
    forgetInFlightTurn(visiblePending);
    setPending(null);
  }

  function reset() {
    if (sending.current) return;
    setRecentResult(null);
    setPending(null);
  }

  return { session, turns, messages, busy, pending: visiblePending, recoveredDraft, submit, discardFailedTurn, reset };
}

function turnFailure(error: unknown): NonNullable<PendingTurn['failure']> {
  const message = error instanceof Error ? error.message : String(error);
  if (/COACH_SESSION_BUDGET_EXHAUSTED/.test(message)) return 'session_allowance';
  if (/COACH_CAPABILITY_UNAVAILABLE/.test(message)) return 'unavailable';
  if (isCoachAllowanceExhausted(error)) return 'allowance';
  if (isCoachTurnConflict(error)) return 'conflict';
  return 'send';
}
