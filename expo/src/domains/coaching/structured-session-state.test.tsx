// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useStructuredTurn } from './structured-session-state';

vi.mock('./use-coach-conversation', () => ({ newClientTurnId: () => crypto.randomUUID() }));

afterEach(cleanup);

it('restores a failed reply for editing, then sends the edited draft as a new turn', async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error('Invalid structured output')).mockResolvedValue(undefined);
  const { result, rerender } = renderHook(({ ids }) => useStructuredTurn({ count: 5, allowed: true, persistedIds: ids, send }), {
    initialProps: { ids: [] as string[] },
  });
  act(() => result.current.setDraft('Vedo una ragazza.'));
  await act(async () => result.current.send());
  const original = send.mock.calls[0][0];
  expect(result.current.pending?.failed).toBe(true);
  expect(result.current.sending).toBe(false);

  act(() => result.current.edit());
  expect(result.current.pending).toBeNull();
  expect(result.current.error).toBeNull();
  expect(result.current.draft).toBe('Vedo una ragazza.');
  act(() => result.current.setDraft('Vedo una ragazza al tavolo.'));
  await act(async () => result.current.send());
  const edited = send.mock.calls[1][0];
  expect(edited.clientTurnId).not.toBe(original.clientTurnId);
  expect(edited.content).toBe('Vedo una ragazza al tavolo.');
  expect(result.current.sending).toBe(true);
  rerender({ ids: [edited.clientTurnId] });
  expect(result.current.pending).toBeNull();
  expect(result.current.sending).toBe(false);
});

it('retries the same failed turn without duplicating it or losing a newer draft', async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error('Invalid structured output')).mockResolvedValue(undefined);
  const { result } = renderHook(() => useStructuredTurn({ count: 5, allowed: true, persistedIds: [], send }));
  act(() => result.current.setDraft('Vedo la strada.'));
  await act(async () => result.current.send());
  act(() => result.current.setDraft('E anche un tavolo.'));
  await act(async () => result.current.retry?.());
  expect(send.mock.calls[1][0]).toEqual(send.mock.calls[0][0]);
  expect(result.current.draft).toBe('E anche un tavolo.');
});

it('allows scene help after a failed reply and dismisses failed help without overwriting the draft', async () => {
  const send = vi.fn().mockRejectedValue(new Error('Invalid structured output'));
  const { result } = renderHook(() => useStructuredTurn({ count: 5, allowed: true, persistedIds: [], send }));
  act(() => result.current.setDraft('Vedo la strada.'));
  await act(async () => result.current.send());
  act(() => result.current.setDraft('E un tavolo.'));
  await act(async () => result.current.quick({ content: 'Give me some useful words.', quickAction: 'scene_vocabulary' }));
  expect(send).toHaveBeenCalledTimes(2);
  expect(result.current.pending?.quickAction).toBe('scene_vocabulary');
  act(() => result.current.edit());
  expect(result.current.pending).toBeNull();
  expect(result.current.error).toBeNull();
  expect(result.current.draft).toBe('Vedo la strada.\nE un tavolo.');
});
