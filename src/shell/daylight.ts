/**
 * Where the light is coming from right now, derived from the learner's local
 * hour. Shadows and glows read these; backgrounds and text never do, so daylight
 * can never move a contrast ratio.
 */
export type Daylight = {
  /** 0 at night, 1 at midday. Drives shadow softness and specular strength. */
  elevation: number;
  /** 0 cool, 1 warm. Drives the hue mixed into shadows and glows. */
  warmth: number;
  /** -1 light from the east, +1 from the west. Drives shadow offset direction. */
  x: number;
};

const NIGHT: Daylight = { elevation: 0, warmth: 0.08, x: 0 };

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * `hour` is a fractional local hour (13.5 is 13:30). Sunrise and sunset are
 * fixed rather than astronomical: the point is that 7am and 11pm differ, not
 * that the app tracks the actual sun.
 */
export function daylightAt(hour: number): Daylight {
  const SUNRISE = 6;
  const SUNSET = 20;
  if (hour <= SUNRISE || hour >= SUNSET) return NIGHT;

  const dayProgress = (hour - SUNRISE) / (SUNSET - SUNRISE);

  // Peaks at solar noon, easing in and out through the golden hours.
  const elevation = Math.sin(dayProgress * Math.PI);

  // Warm low and at both ends of the day, neutral when the sun is high.
  const warmth = 1 - smoothstep(0.15, 0.5, Math.min(dayProgress, 1 - dayProgress) * 2);

  // Light travels east to west across the day.
  const x = dayProgress * 2 - 1;

  return { elevation, warmth, x };
}

export function daylightVariables(daylight: Daylight): Record<string, string> {
  const { elevation, warmth, x } = daylight;
  // Warm afternoon gold through to cool night blue.
  const tint = `color-mix(in oklch, oklch(0.72 0.11 68) ${(warmth * 100).toFixed(1)}%, oklch(0.45 0.06 258))`;
  return {
    "--daylight-elevation": elevation.toFixed(3),
    "--daylight-warmth": warmth.toFixed(3),
    "--daylight-x": x.toFixed(3),
    "--daylight-tint": tint,
  };
}

/** Milliseconds until the next hour boundary, so the page can re-light itself. */
export function millisecondsToNextHour(now: Date) {
  return (60 - now.getMinutes()) * 60_000 - now.getSeconds() * 1_000;
}
