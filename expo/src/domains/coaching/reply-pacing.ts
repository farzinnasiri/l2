/**
 * The pause before L2's next bubble, as if L2 waited for the last one to be read and then typed this one: longer after
 * a long bubble, a little longer before one, never a flat beat (that reads as a machine) and never so long the thread stalls.
 */
export function bubbleGap(previousChars: number, nextChars: number, random = Math.random()) {
  const base = Math.min(2400, Math.max(800, 550 + previousChars * 24 + nextChars * 10));
  return Math.round(base * (0.85 + random * 0.3));
}

/** A reaction lands first, the way a friend reacts before they start typing; the reply follows a beat later. */
export function reactionBeat(random = Math.random()) {
  return Math.round(650 + random * 250);
}
