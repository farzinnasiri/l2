export const HOME_SHEET_SPRING = { mass: 0.8, stiffness: 320, damping: 32 } as const;

export const HOME_SHEET_COMMIT = 0.5;
export const HOME_SHEET_FLICK = 1.2;
export const HOME_SHEET_FLICK_MIN_PULL = 0.32;
export const HOME_SHEET_GESTURE_PX = 680;
export const HOME_SHEET_WHEEL_CAP = 18;

export function nextHomeSheetPage(input: {
  page: "home" | "progress";
  closed: number;
  velocity: number;
}): "home" | "progress" {
  const pulled = 1 - input.closed;
  if (input.velocity >= HOME_SHEET_FLICK && pulled >= HOME_SHEET_FLICK_MIN_PULL) return "progress";
  if (input.velocity <= -HOME_SHEET_FLICK && input.closed >= HOME_SHEET_FLICK_MIN_PULL) return "home";
  if (input.page === "home") return input.closed <= 1 - HOME_SHEET_COMMIT ? "progress" : "home";
  return input.closed >= HOME_SHEET_COMMIT ? "home" : "progress";
}

export function clampHomeSheetClosed(closed: number) {
  if (closed < 0) return closed * 0.35;
  if (closed > 1) return 1 + (closed - 1) * 0.35;
  return closed;
}

export function resistedHomeSheetDelta(deltaPx: number, closed: number) {
  const nearRest = Math.max(closed, 1 - closed);
  const gain = 0.22 + 0.38 * (1 - nearRest);
  const scaled = deltaPx * gain;
  return Math.max(-HOME_SHEET_WHEEL_CAP, Math.min(HOME_SHEET_WHEEL_CAP, scaled));
}

export function homeSheetTransformY(input: {
  closed: number;
  viewportHeight: number;
  headerHeight: number;
}) {
  const open = Math.max(0, input.headerHeight);
  const travel = Math.max(160, input.viewportHeight - open);
  return open + travel * input.closed;
}
