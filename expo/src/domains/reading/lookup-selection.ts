const MAX_PHRASE_WORDS = 6;
export function nextSelection(current: { first: number; last: number } | null, tapped: number) {
  if (!current || current.first !== current.last || tapped === current.first) return { first: tapped, last: tapped };
  const first = Math.min(current.first, tapped);
  const last = Math.max(current.first, tapped);
  return last - first < MAX_PHRASE_WORDS ? { first, last } : { first: tapped, last: tapped };
}
