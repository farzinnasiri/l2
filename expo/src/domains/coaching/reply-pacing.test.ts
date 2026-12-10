import { describe, expect, it } from 'vitest';
import { bubbleGap, reactionBeat } from './reply-pacing';

describe('reply pacing', () => {
  it('waits longer after a long bubble than after a single word', () => {
    expect(bubbleGap(140, 40, 0.5)).toBeGreaterThan(bubbleGap(4, 40, 0.5));
  });

  it('keeps every gap between a deliberate beat and a short pause, whatever the lengths', () => {
    for (const [previous, next] of [[0, 0], [1, 1], [40, 30], [400, 400]]) {
      for (const random of [0, 0.5, 0.999]) {
        const gap = bubbleGap(previous, next, random);
        expect(gap).toBeGreaterThanOrEqual(680);
        expect(gap).toBeLessThanOrEqual(2760);
      }
    }
  });

  it('never repeats the same gap for the same lengths, so the rhythm does not read as a machine', () => {
    expect(bubbleGap(40, 40, 0.1)).not.toBe(bubbleGap(40, 40, 0.9));
  });

  it('lets four long bubbles arrive within about eight seconds', () => {
    expect(bubbleGap(300, 300, 0.999) * 3).toBeLessThanOrEqual(8_300);
  });

  it('lands a reaction a short beat before the reply', () => {
    expect(reactionBeat(0)).toBe(650);
    expect(reactionBeat(0.999)).toBeLessThanOrEqual(900);
  });
});
