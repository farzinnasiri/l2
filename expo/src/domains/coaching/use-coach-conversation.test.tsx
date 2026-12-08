// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { getFunctionName } from 'convex/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Id } from '@backend/_generated/dataModel';
import { useCoachConversation, type CoachMessage } from './use-coach-conversation';

const store = new Map<string, string>();
const live = vi.hoisted(() => ({ turns: [] as unknown[], sendTurn: vi.fn(), createGeneral: vi.fn() }));

vi.mock('@/platform/storage/local-value', () => ({
  localValue: {
    get: (key: string) => store.get(key) ?? null,
    set: (key: string, value: string) => store.set(key, value),
    remove: (key: string) => store.delete(key),
  },
}));
vi.mock('@/platform/audio/interaction-sound', () => ({ useInteractionSound: () => () => {} }));
vi.mock('convex/react', () => ({
  useMutation: () => live.createGeneral,
  useAction: () => live.sendTurn,
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === 'skip') return undefined;
    return getFunctionName(ref).endsWith(':get')
      ? { id: coachSessionId, origin: 'chat', generalConversationId: 'conversation', turnCount: 2 }
      : live.turns;
  },
}));

const coachSessionId = 'session' as Id<'coachSessions'>;
const learningProfileId = 'profile' as Id<'learningProfiles'>;
const open = () => renderHook(() => useCoachConversation({ learningProfileId, coachSessionId, selectSession: () => {} }));

beforeEach(() => {
  store.clear();
  live.turns = [];
  live.sendTurn.mockReset().mockReturnValue(new Promise(() => {}));
  live.createGeneral.mockReset().mockReturnValue(new Promise(() => {}));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('keeps a sent message on screen after a reload until its reply lands, and blocks a second send', async () => {
  const first = open();
  await act(async () => { first.result.current.submit({ content: 'Ciao, come va?' }); });
  const clientTurnId = live.sendTurn.mock.calls[0][0].clientTurnId;
  first.unmount();

  const reloaded = open();
  expect(reloaded.result.current.pending).toMatchObject({ content: 'Ciao, come va?', clientTurnId });
  expect(reloaded.result.current.pending?.failure).toBeUndefined();
  let sentAgain = true;
  act(() => { sentAgain = reloaded.result.current.submit({ content: 'Ciao, come va?' }); });
  expect(sentAgain).toBe(false);
  expect(live.sendTurn).toHaveBeenCalledTimes(1);

  live.turns = [{ _id: 'reply', role: 'assistant', content: 'Bene!', clientTurnId, sequence: 3 } as unknown as CoachMessage];
  reloaded.rerender();
  expect(reloaded.result.current.pending).toBeNull();
  expect(store.size).toBe(0);
});

it('offers a retry of the same turn when the reply never lands after a reload', async () => {
  vi.useFakeTimers();
  const first = open();
  await act(async () => { first.result.current.submit({ content: 'Ciao' }); });
  const clientTurnId = live.sendTurn.mock.calls[0][0].clientTurnId;
  first.unmount();

  const reloaded = open();
  expect(reloaded.result.current.pending?.failure).toBeUndefined();
  act(() => { vi.advanceTimersByTime(151_000); });
  expect(reloaded.result.current.pending).toMatchObject({ clientTurnId, failure: 'send' });
});

it('restores nothing when the reply landed while the page was away', async () => {
  const first = open();
  await act(async () => { first.result.current.submit({ content: 'Ciao' }); });
  const clientTurnId = live.sendTurn.mock.calls[0][0].clientTurnId;
  first.unmount();

  live.turns = [{ _id: 'reply', role: 'assistant', content: 'Ciao!', clientTurnId, sequence: 3 } as unknown as CoachMessage];
  const reloaded = open();
  expect(reloaded.result.current.pending).toBeNull();
  expect(store.size).toBe(0);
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

it('puts the first message back in the composer after a reload while its conversation was still being created', async () => {
  const openHome = () => renderHook(() => useCoachConversation({ learningProfileId, coachSessionId: null, selectSession: () => {} }));
  const first = openHome();
  expect(first.result.current.recoveredDraft).toBeNull();
  await act(async () => { first.result.current.submit({ content: 'Vorrei prenotare un tavolo' }); });
  first.unmount();

  const reloaded = openHome();
  expect(reloaded.result.current.recoveredDraft).toBe('Vorrei prenotare un tavolo');
  reloaded.unmount();
  expect(openHome().result.current.recoveredDraft).toBeNull();
});

it('forgets the first message once its conversation exists and the send is under way', async () => {
  live.createGeneral.mockResolvedValue({ id: coachSessionId, turnCount: 0 });
  const first = renderHook(() => useCoachConversation({ learningProfileId, coachSessionId: null, selectSession: () => {} }));
  await act(async () => { first.result.current.submit({ content: 'Ciao' }); });
  expect([...store.keys()]).toEqual([`l2:in-flight-turn:${coachSessionId}`]);
});

it('sends a reply from Home into the conversation L2 opened with a check-in', async () => {
  const checkInSessionId = 'check-in' as Id<'coachSessions'>;
  const selectSession = vi.fn();
  const home = renderHook(() => useCoachConversation({
    learningProfileId, coachSessionId: null, selectSession,
    continueSession: { coachSessionId: checkInSessionId, turnCount: 0 },
  }));
  await act(async () => { home.result.current.submit({ content: 'Sì, iniziamo piano' }); });
  expect(live.createGeneral).not.toHaveBeenCalled();
  expect(selectSession).toHaveBeenCalledWith(checkInSessionId);
  expect(live.sendTurn).toHaveBeenCalledWith(expect.objectContaining({
    coachSessionId: checkInSessionId, expectedTurnCount: 0, content: 'Sì, iniziamo piano',
  }));
});
