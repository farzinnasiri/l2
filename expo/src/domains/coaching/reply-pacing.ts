export function bubbleGap(previousChars: number, nextChars: number, random = Math.random()) {
  const base = Math.min(2400, Math.max(800, 550 + previousChars * 24 + nextChars * 10));
  return Math.round(base * (0.85 + random * 0.3));
}

export function reactionBeat(random = Math.random()) {
  return Math.round(650 + random * 250);
}
