import { expect, it } from 'vitest';
import { beginsWithWords, insertIntoDraft, openSentenceStart, replacingLosesDraft, withoutWordsAlreadyBefore } from './reply-draft';

const atEnd = (draft: string) => ({ start: draft.length, end: draft.length });

it('turns a sentence start and a tapped phrase into one correctly spaced reply', () => {
  const start = openSentenceStart('Stanno guardando');
  const phrase = withoutWordsAlreadyBefore(start, 'guardando lo schermo del laptop');
  expect(insertIntoDraft(start, atEnd(start), phrase)).toEqual({
    draft: 'Stanno guardando lo schermo del laptop', cursor: 'Stanno guardando lo schermo del laptop'.length,
  });
});

it('says when a start would discard what the learner wrote, and when it only continues it', () => {
  expect(replacingLosesDraft('they are looking at a laptoo', 'Stanno guardando')).toBe(true);
  expect(replacingLosesDraft('stanno', 'Stanno guardando')).toBe(false);
  expect(replacingLosesDraft('  ', 'Stanno guardando')).toBe(false);
  expect(beginsWithWords('Stanno guardando lo', 'Stanno guardando')).toBe(true);
  expect(beginsWithWords('Stanno guardandoci', 'Stanno guardando')).toBe(false);
});

it.each([
  ['Vedo sul tavolo.', { start: 4, end: 4 }, 'un libro', 'Vedo un libro sul tavolo.', 13],
  ['Vedo un book, forse.', { start: 8, end: 12 }, 'libro', 'Vedo un libro, forse.', 13],
  ['Vedo l’', { start: 7, end: 7 }, 'albero', 'Vedo l’albero', 13],
  ['Un po’', { start: 6, end: 6 }, 'alto', 'Un po’ alto', 11],
])('puts help at the cursor in “%s” without touching the rest', (draft, selection, text, expected, cursor) => {
  expect(insertIntoDraft(draft, selection, text)).toEqual({ draft: expected, cursor });
});
