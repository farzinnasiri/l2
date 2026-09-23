export const DURATION_OPTIONS = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 60, 75, 90, 120, 180, 240,
] as const;

export const MIN_DURATION_MINUTES = DURATION_OPTIONS[0];
export const MAX_DURATION_MINUTES = DURATION_OPTIONS[DURATION_OPTIONS.length - 1];

export function durationIndexForMinutes(minutes: number) {
  let closestIndex = 0;
  for (let index = 1; index < DURATION_OPTIONS.length; index += 1) {
    const currentDistance = Math.abs(DURATION_OPTIONS[index] - minutes);
    const closestDistance = Math.abs(DURATION_OPTIONS[closestIndex] - minutes);
    if (currentDistance < closestDistance) closestIndex = index;
  }
  return closestIndex;
}

export function durationMinutesAtIndex(index: number) {
  const safeIndex = Math.min(DURATION_OPTIONS.length - 1, Math.max(0, Math.round(index)));
  return DURATION_OPTIONS[safeIndex];
}
