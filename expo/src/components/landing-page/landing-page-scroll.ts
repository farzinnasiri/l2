const PILLAR_SCROLL_STOPS = [0, 0.18, 0.36, 0.54, 0.72] as const;

export function teachingPillarIndex(progress: number): number {
  for (let index = PILLAR_SCROLL_STOPS.length - 1; index >= 0; index -= 1) {
    if (progress >= PILLAR_SCROLL_STOPS[index]) return index;
  }
  return 0;
}
