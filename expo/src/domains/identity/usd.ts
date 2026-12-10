/** Dollars at a precision that still shows a fraction of a cent, since most single AI calls cost less than one. */
export function formatUsd(value: number) {
  if (value <= 0) return '$0';
  if (value >= 100) return `$${value.toFixed(0)}`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  if (value >= 0.01) return `$${value.toFixed(3)}`;
  const decimals = Math.max(4, 1 - Math.floor(Math.log10(value)));
  return `$${Number(value.toPrecision(2)).toFixed(decimals)}`;
}

export function formatTokens(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}
