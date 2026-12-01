// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { GettingReadyExperience } from './getting-ready-experience';
import { buildGettingReadyPlan } from './getting-ready-content';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/platform/sensory/sound-effects', () => ({ useSoundEffects: () => ({ playSound: vi.fn() }) }));
vi.mock('./getting-ready-effects', () => ({ FaceWithAccessory: () => null, LanguageAura: () => null }));
vi.mock('./getting-ready-progress', () => ({ GettingReadyPreparationPanel: () => null, ListenEcho: () => null, StatusLine: () => null }));
vi.mock('./getting-ready-reveal', () => ({ GettingReadyReveal: () => null }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('keeps provider diagnostics in logs while offering a usable preparation retry', async () => {
  const providerError = '429 You have no credits remaining. Troubleshooting URL: https://docs.langchain.com/oss/javascript/langchain/errors/MODEL_RATE_LIMIT/';
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const retry = vi.fn().mockRejectedValue(new Error(providerError));
  const plan = buildGettingReadyPlan({
    displayName: 'Elena', birthYear: 1990, learningLanguage: 'it', proficiencyLevel: 1,
    interestAreas: [], interests: [], coachStyle: 1, desiredLanguageSelf: { contexts: ['independence'], qualities: ['warm'] },
    trainingRhythm: 'flow', exposureChannels: ['l2_only'], coachDaysPerWeek: null,
  });
  const { container } = render(<GettingReadyExperience plan={plan}
    termPreparation={{ status: 'error', terms: [], error: providerError }}
    preparationStatus="failed" preparationError={providerError}
    onRetryPreparation={retry} onCompleteWelcome={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(retry).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' }).hasAttribute('disabled')).toBe(false));
  expect(container.textContent).not.toMatch(/429|credits|langchain|https:|MODEL_RATE_LIMIT/);
  expect(container.textContent).toContain('Italian');
  expect(log).toHaveBeenCalledWith('Learning Profile preparation failed:', providerError);
  expect(log).toHaveBeenCalledWith('Learning Profile preparation retry failed:', expect.any(Error));
});
