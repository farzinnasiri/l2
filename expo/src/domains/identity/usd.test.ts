import { describe, expect, it } from 'vitest';
import { formatTokens, formatUsd } from './usd';

describe('formatUsd', () => {
  it('keeps a fraction of a cent readable and larger sums short', () => {
    expect(formatUsd(0)).toBe('$0');
    expect(formatUsd(0.000412)).toBe('$0.00041');
    expect(formatUsd(0.0042)).toBe('$0.0042');
    expect(formatUsd(0.0526)).toBe('$0.053');
    expect(formatUsd(3.456)).toBe('$3.46');
    expect(formatUsd(123.4)).toBe('$123');
  });
});

describe('formatTokens', () => {
  it('rounds to thousands and millions', () => {
    expect(formatTokens(950)).toBe('950');
    expect(formatTokens(12_400)).toBe('12k');
    expect(formatTokens(2_150_000)).toBe('2.1M');
  });
});
