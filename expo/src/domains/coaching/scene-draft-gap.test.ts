import { expect, it } from 'vitest';
import { phraseForGap, sceneDraftGap } from './scene-draft-gap';

it('protects the surrounding draft when L2 repeats it around a selected gap', () => {
  const draft = 'Vedo un libro open sul tavolo.';
  const gap = sceneDraftGap(draft, { start: 13, end: 19 });
  expect(gap.context).toBe('Vedo un libro ⟦open⟧ sul tavolo.');
  const phrase = phraseForGap(gap, 'Vedo un libro aperto sul tavolo.');
  expect(draft.slice(0, gap.selection.start) + phrase + draft.slice(gap.selection.end)).toBe('Vedo un libro aperto sul tavolo.');
});

it('centers a private request on the chosen phrase even beyond the first 500 characters', () => {
  const before = 'È una bella giornata. '.repeat(30);
  const draft = before + 'at the bar' + ' nel centro di Milano.'.repeat(30);
  const gap = sceneDraftGap(draft, { start: before.length, end: before.length + 10 });
  expect(gap.context.length).toBeLessThanOrEqual(500);
  expect(gap.context).toContain('giornata. ⟦at the bar⟧ nel centro');
  expect(phraseForGap(gap, 'al bar')).toBe('al bar');
});
