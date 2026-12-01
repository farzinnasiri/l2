// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TTSProvider } from '../../../shell/tts-provider';
import { useTTS } from '@/platform/audio/tts-context';

const state = vi.hoisted(() => ({
  profile: null as { learningProfileId: string; setupStatus: 'pending_setup' | 'completed' } | null,
  generate: vi.fn(),
  cacheGet: vi.fn(),
  cacheSet: vi.fn(),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/onboarding' }));
vi.mock('convex/react', () => ({ useAction: () => state.generate }));
vi.mock('@/domains/learning-profile/ui/language-context', () => ({
  useLanguage: () => ({ language: 'it', profile: state.profile }),
  LANGUAGES: { it: { label: 'Italian' } },
}));
vi.mock('@/platform/audio/tts-cache', () => ({ ttsCache: { get: state.cacheGet, set: state.cacheSet } }));

beforeEach(() => {
  vi.clearAllMocks();
  state.profile = null;
  state.cacheGet.mockResolvedValue(null);
  state.cacheSet.mockResolvedValue(undefined);
  state.generate.mockResolvedValue('audio');
});
afterEach(cleanup);

it('skips all speech entrypoints before setup and permits prefetch once setup completes', async () => {
  const { result, rerender } = renderHook(useTTS, { wrapper: TTSProvider });
  await act(async () => result.current.prefetch('Ciao'));
  state.profile = { learningProfileId: 'italian', setupStatus: 'pending_setup' };
  rerender();
  await act(async () => {
    await result.current.prefetch('Ciao');
    await result.current.play('Ciao');
    await result.current.playSequence([{ id: 'greeting', text: 'Ciao' }]);
  });
  expect(state.generate).not.toHaveBeenCalled();
  expect(state.cacheGet).not.toHaveBeenCalled();
  state.profile = { ...state.profile, setupStatus: 'completed' };
  rerender();
  await act(async () => result.current.prefetch('Ciao'));
  expect(state.generate).toHaveBeenCalledOnce();
});

it('does not send a stale prefetch if the active profile changes during the cache read', async () => {
  let finishCache!: (value: null) => void;
  state.cacheGet.mockReturnValue(new Promise<null>(resolve => { finishCache = resolve; }));
  state.profile = { learningProfileId: 'italian', setupStatus: 'completed' };
  const { result, rerender } = renderHook(useTTS, { wrapper: TTSProvider });
  let request!: Promise<void>;
  act(() => { request = result.current.prefetch('Ciao'); });
  state.profile = { learningProfileId: 'spanish', setupStatus: 'pending_setup' };
  rerender();
  await act(async () => { finishCache(null); await request; });
  expect(state.generate).not.toHaveBeenCalled();
});
