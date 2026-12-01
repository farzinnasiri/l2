import { useCallback, useEffect, useRef, useState } from 'react';
import { runWithOneTransientRetry } from '@l2/domains/coaching/client/transient-action-retry';
import type { SceneDescriptionQuickAction } from '@l2/domains/coaching/quick-actions';
import { newClientTurnId } from './use-coach-conversation';
import { structuredError } from './structured-model';

type Turn = { content: string; quickAction?: SceneDescriptionQuickAction };
type Pending = Turn & { clientTurnId: string; expectedTurnCount: number; conflict?: boolean; failed?: boolean };

export function useStructuredTurn({ count, allowed, persistedIds, send }: {
  count: number;
  allowed: boolean;
  persistedIds: (string | undefined)[];
  send: (turn: Pending) => Promise<unknown>;
}) {
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flight = useRef(false);
  const received = Boolean(pending && persistedIds.includes(pending.clientTurnId));
  // Keep a successful turn pending until the subscription catches up.
  const visible = received ? null : pending;

  async function submit(input: Turn, retry?: Pending) {
    const content = input.content.trim();
    if (!allowed || !content || flight.current || (visible && !visible.failed && !retry)) return;
    flight.current = true;
    const turn: Pending = {
      content,
      quickAction: input.quickAction,
      clientTurnId: retry?.clientTurnId ?? newClientTurnId(),
      expectedTurnCount: retry && !retry.conflict ? retry.expectedTurnCount : count,
    };
    if (turn.quickAction && visible?.failed && !visible.quickAction) {
      setDraft(current => current ? `${visible.content}\n${current}` : visible.content);
    }
    setPending(turn);
    setError(null);
    if (!turn.quickAction && !retry) setDraft('');
    try { await runWithOneTransientRetry(() => send(turn)); }
    catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setPending({ ...turn, failed: true, conflict: /TURN_CONFLICT/.test(message) });
      setError(structuredError(reason, 'Couldn’t confirm your reply.'));
    } finally {
      flight.current = false;
    }
  }

  function edit() {
    if (!visible?.failed) return;
    if (!visible.quickAction) setDraft(current => current ? `${visible.content}\n${current}` : visible.content);
    setPending(null);
    setError(null);
  }

  return {
    draft, setDraft, pending: visible, error: visible ? error : null,
    sending: Boolean(visible && !visible.failed),
    send: () => void submit({ content: draft }),
    quick: (input: Turn) => void submit(input),
    retry: visible?.failed && allowed && (!visible.conflict || count !== visible.expectedTurnCount)
      ? () => void submit(visible, visible) : undefined,
    edit,
  };
}

export function useStructuredOperation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flight = useRef(false);

  async function run(work: () => Promise<unknown>, fallback: string) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError(null);
    try { await work(); }
    catch (reason) { setError(structuredError(reason, fallback)); }
    finally {
      flight.current = false;
      setBusy(false);
    }
  }

  return { busy, error, clearError: () => setError(null), run };
}

export function useStructuredReview({ needed, status, generate }: {
  needed: boolean;
  status?: 'pending' | 'generating' | 'ready' | 'failed';
  generate: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const attempted = useRef(false);
  const flight = useRef(false);

  const request = useCallback(async () => {
    if (flight.current) return;
    flight.current = true;
    attempted.current = true;
    setBusy(true);
    setFailed(false);
    try { await generate(); }
    catch { setFailed(true); }
    finally { flight.current = false; setBusy(false); }
  }, [generate]);

  useEffect(() => {
    if (needed && (!status || status === 'pending') && !attempted.current) void request();
  }, [needed, request, status]);

  return { failed: failed || (!busy && status === 'failed'), busy: busy || (!failed && status === 'generating'), onRetry: () => void request() };
}
