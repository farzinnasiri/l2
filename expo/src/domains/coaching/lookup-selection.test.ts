import { describe, expect, it } from 'vitest';
import { nextSelection } from './lookup-selection';

describe('looking up from a bubble', () => {
  it('selects the word you tap first', () => {
    expect(nextSelection(null, 3)).toEqual({ first: 3, last: 3 });
  });

  it('makes a phrase from a second word within reach, in either direction', () => {
    expect(nextSelection({ first: 3, last: 3 }, 5)).toEqual({ first: 3, last: 5 });
    expect(nextSelection({ first: 5, last: 5 }, 3)).toEqual({ first: 3, last: 5 });
  });

  it('starts over when the second word is too far for a phrase', () => {
    expect(nextSelection({ first: 0, last: 0 }, 9)).toEqual({ first: 9, last: 9 });
  });

  it('starts over after a phrase, and when you tap the selected word again', () => {
    expect(nextSelection({ first: 2, last: 4 }, 6)).toEqual({ first: 6, last: 6 });
    expect(nextSelection({ first: 2, last: 2 }, 2)).toEqual({ first: 2, last: 2 });
  });
});
