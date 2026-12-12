import { describe, expect, it } from 'vitest';
import { sentenceChanges } from './sentence-changes';

const changed = (parts: { text: string; changed: boolean }[]) => parts.filter(part => part.changed).map(part => part.text);

describe('sentenceChanges', () => {
  it('marks only the words that differ', () => {
    const { before, after } = sentenceChanges('la donna è indicando la mappa', 'La donna sta indicando la mappa.');
    expect(changed(before)).toEqual(['è']);
    expect(changed(after)).toEqual(['sta']);
  });

  it('handles added and removed words', () => {
    const { before, after } = sentenceChanges('due tazze con caffè', 'Ci sono due tazze di caffè');
    expect(changed(before)).toEqual(['con']);
    expect(changed(after)).toEqual(['Ci', 'sono', 'di']);
  });
});
