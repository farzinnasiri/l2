// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { getFunctionName } from 'convex/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Id } from '@backend/_generated/dataModel';
import { useCoachConversation, type CoachMessage } from './use-coach-conversation';

const store = new Map<string, string>();
const live = vi.hoisted(() => ({ turns: [] as unknown[], sendTurn: vi.fn(), createGeneral: vi.fn() }));
const coachSessionId = 'session' as Id<'coachSessions'>;
const learningProfileId = 'profile' as Id<'learningProfiles'>;

vi.mock('@/platform/storage/local-value', () => ({ localValue: { get: (k: string) => store.get(k) ?? null, set: (k: string, v: string) => store.set(k, v), remove: (k: string) => store.delete(k) } }));
vi.mock('@/platform/audio/interaction-sound', () => ({ useInteractionSound: () => () => {} }));
vi.mock('convex/react', () => ({
  useMutation: () => live.createGeneral, useAction: () => live.sendTurn,
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => args === 'skip' ? undefined
    : getFunctionName(ref).endsWith(':get') ? { id: coachSessionId, origin: 'chat', generalConversationId: 'conversation', turnCount: 2 } : live.turns,
}));

const open = (sessionId: Id<'coachSessions'> | null = coachSessionId, selectSession = () => {}, continueSession?: { coachSessionId: Id<'coachSessions'>; turnCount: number }) =>
  renderHook(() => useCoachConversation({ learningProfileId, coachSessionId: sessionId, selectSession, continueSession }));

beforeEach(() => { store.clear(); live.turns = []; live.sendTurn.mockReset().mockReturnValue(new Promise(() => {})); live.createGeneral.mockReset().mockReturnValue(new Promise(() => {})); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

it('persists an in-flight turn across reloads, locks double submit, times out to retry, and clears on reply', async () => {
  vi.useFakeTimers();
  const first = open();
  await act(async () => { first.result.current.submit({ content: 'Ciao, come va?' }); });
  const clientTurnId = live.sendTurn.mock.calls[0][0].clientTurnId;
  first.unmount();
  const reloaded = open();
  expect(reloaded.result.current.pending).toMatchObject({ content: 'Ciao, come va?', clientTurnId });
  let sentAgain = true;
  act(() => { sentAgain = reloaded.result.current.submit({ content: 'Ciao, come va?' }); });
  expect([sentAgain, live.sendTurn.mock.calls.length]).toEqual([false, 1]);
  act(() => { vi.advanceTimersByTime(151_000); });
  expect(reloaded.result.current.pending).toMatchObject({ clientTurnId, failure: 'send' });
  live.turns = [{ _id: 'reply', role: 'assistant', content: 'Bene!', clientTurnId, sequence: 3 } as unknown as CoachMessage];
  reloaded.rerender();
  expect(reloaded.result.current.pending).toBeNull();
  expect(store.size).toBe(0);
});

it('recovers a first-message draft across reload until the conversation exists', async () => {
  const first = open(null);
  await act(async () => { first.result.current.submit({ content: 'Vorrei prenotare un tavolo' }); });
  first.unmount();
  const reloaded = open(null);
  expect(reloaded.result.current.recoveredDraft).toBe('Vorrei prenotare un tavolo');
  reloaded.unmount();
  expect(open(null).result.current.recoveredDraft).toBeNull();
  live.createGeneral.mockResolvedValue({ id: coachSessionId, turnCount: 0 });
  const started = open(null);
  await act(async () => { started.result.current.submit({ content: 'Ciao' }); });
  expect([...store.keys()]).toEqual([`l2:in-flight-turn:${coachSessionId}`]);
});

it('leaves a newer turn from another tab saved when an older send finishes', async () => {
  let finish: (value: unknown) => void = () => {};
  live.sendTurn.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const tab = open();
  await act(async () => { tab.result.current.submit({ content: 'Prima' }); });
  const newer = JSON.stringify({ turn: { content: 'Seconda', clientTurnId: 'other-tab', coachSessionId, expectedTurnCount: 4 }, sentAt: Date.now() });
  store.set(`l2:in-flight-turn:${coachSessionId}`, newer);
  await act(async () => { finish({ turnCount: 4 }); });
  expect(store.get(`l2:in-flight-turn:${coachSessionId}`)).toBe(newer);
});

it('sends a reply from Home into the conversation L2 opened with a check-in', async () => {
  const checkInSessionId = 'check-in' as Id<'coachSessions'>;
  const selectSession = vi.fn();
  const home = open(null, selectSession, { coachSessionId: checkInSessionId, turnCount: 0 });
  await act(async () => { home.result.current.submit({ content: 'Sì, iniziamo piano' }); });
  expect(live.createGeneral).not.toHaveBeenCalled();
  expect(selectSession).toHaveBeenCalledWith(checkInSessionId);
  expect(live.sendTurn).toHaveBeenCalledWith(expect.objectContaining({ coachSessionId: checkInSessionId, expectedTurnCount: 0, content: 'Sì, iniziamo piano' }));
});
