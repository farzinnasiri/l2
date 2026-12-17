import { describe, expect, it } from 'vitest';
import { practiceTurnRows } from './turn-rows';

describe('practiceTurnRows', () => {
  it('keys a turn by the id its pending copy and L2’s reply share', () => {
    expect(practiceTurnRows([
      { _id: 'a', role: 'user', clientTurnId: 't1' },
      { _id: 'b', role: 'assistant', clientTurnId: 't1' },
      { _id: 'c', role: 'assistant', clientTurnId: 't1' },
    ])).toEqual(['t1:user', 't1:assistant', 'c:assistant']);
  });
});
