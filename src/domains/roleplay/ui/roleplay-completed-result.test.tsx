// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { RoleplayCompletedResult } from './roleplay-completed-result';

afterEach(cleanup);

it('finishes an empty session without generating or showing an assessment and lets the learner retry', () => {
  const generate = vi.fn();
  const retry = vi.fn();
  render(<RoleplayCompletedResult messages={[{ role: 'npc', content: 'Pronto?' }]} hasReview={false}
    generateReview={generate} onRetry={retry}><div>Building your review</div></RoleplayCompletedResult>);
  expect(generate).not.toHaveBeenCalled();
  expect(screen.queryByText('Building your review')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Try another roleplay/i }));
  expect(retry).toHaveBeenCalledOnce();
});

it('waits for confirmed messages before requesting one review and retains assessed results', async () => {
  const generate = vi.fn().mockResolvedValue(undefined);
  const props = { hasReview: false, generateReview: generate, onRetry: vi.fn(), children: <div>Assessment</div> };
  const { rerender } = render(<RoleplayCompletedResult {...props} messages={undefined} />);
  expect(generate).not.toHaveBeenCalled();
  const messages = [{ role: 'user', content: 'Buongiorno.' }];
  await act(async () => rerender(<RoleplayCompletedResult {...props} messages={messages} />));
  rerender(<RoleplayCompletedResult {...props} messages={messages} hasReview />);
  expect(generate).toHaveBeenCalledOnce();
  expect(screen.getByText('Assessment')).toBeTruthy();
});
