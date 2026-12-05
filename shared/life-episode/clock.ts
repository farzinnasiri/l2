import type { LifeCharacter, LifeTimeSlot, LifeVenue } from "./world_pack";

export const REAL_MINUTES_PER_GAME_HOUR = 2;
export const DAY_START_MINUTES = 8 * 60;
export const DAY_END_MINUTES = 23 * 60;

const MINUTES_PER_DAY = 24 * 60;
const REAL_MS_PER_GAME_MINUTE = REAL_MINUTES_PER_GAME_HOUR * 1_000;
export const ACTIVE_DAY_DURATION_MS = (DAY_END_MINUTES - DAY_START_MINUTES) * REAL_MS_PER_GAME_MINUTE;

function minutesOfDay(minutes: number): number {
  return ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function clockMinutesFromActiveMs(dayStartMinutes: number, activeDayMs: number): number {
  return minutesOfDay(dayStartMinutes + Math.max(0, activeDayMs) / REAL_MS_PER_GAME_MINUTE);
}

export function formatGameClock(minutes: number): string {
  const whole = Math.floor(minutesOfDay(minutes));
  return [Math.floor(whole / 60), whole % 60].map(part => String(part).padStart(2, "0")).join(":");
}

export function timeSlotForMinutes(minutes: number): LifeTimeSlot {
  const local = minutesOfDay(minutes);
  if (local >= 6 * 60 && local < 11 * 60 + 30) return "morning";
  if (local >= 11 * 60 + 30 && local < 17 * 60) return "afternoon";
  if (local >= 17 * 60 && local < 20 * 60 + 30) return "evening";
  return "night";
}

const labels = {
  en: { morning: "Morning", afternoon: "Afternoon", evening: "Sunset", night: "Night" },
  it: { morning: "Mattina", afternoon: "Pomeriggio", evening: "Tramonto", night: "Sera" },
};

export function timeSlotLabel(slot: LifeTimeSlot, locale: string): string {
  return (locale.toLowerCase().split(/[-_]/)[0] === "it" ? labels.it : labels.en)[slot];
}

// Minute, tint RGB, ambient alpha, lamp glow, warm window alpha.
const lightingStops = [
  [0, 27, 41, 102, 0.51, 1, 0.88],
  [4 * 60, 27, 41, 102, 0.51, 1, 0.88],
  [6 * 60, 246, 164, 117, 0.25, 0.38, 0.32],
  [8 * 60, 255, 213, 155, 0.08, 0, 0],
  [13 * 60, 255, 237, 203, 0.02, 0, 0],
  [17 * 60, 255, 176, 105, 0.12, 0.06, 0.08],
  [19 * 60, 224, 121, 106, 0.25, 0.4, 0.35],
  [20 * 60 + 30, 89, 66, 132, 0.37, 0.78, 0.74],
  [23 * 60, 27, 41, 102, 0.51, 1, 0.88],
  [MINUTES_PER_DAY, 27, 41, 102, 0.51, 1, 0.88],
] as const;

export function lightingForMinutes(minutes: number) {
  const local = minutesOfDay(minutes);
  const next = lightingStops.findIndex(stop => stop[0] > local);
  const from = lightingStops[next - 1];
  const to = lightingStops[next];
  const position = (local - from[0]) / (to[0] - from[0]);
  const blend = position * position * (3 - 2 * position);
  const mix = (index: 1 | 2 | 3 | 4 | 5 | 6) => from[index] + (to[index] - from[index]) * blend;
  const ambientAlpha = mix(4);
  return {
    tintRgba: `rgba(${mix(1).toFixed(2)}, ${mix(2).toFixed(2)}, ${mix(3).toFixed(2)}, ${ambientAlpha.toFixed(5)})`,
    ambientAlpha,
    lampGlow: mix(5),
    phase: timeSlotForMinutes(local),
    warmWindowAlpha: mix(6),
  };
}

export function characterVenueAtTime(character: LifeCharacter, slot: LifeTimeSlot): string {
  return character.schedule[slot];
}

export function venueOpenAtMinutes(venue: LifeVenue, minutes: number): boolean {
  const local = minutesOfDay(minutes);
  return venue.openingHours?.some(({ opens, closes }) =>
    opens <= closes ? local >= opens && local < closes : local >= opens || local < closes,
  ) ?? true;
}
