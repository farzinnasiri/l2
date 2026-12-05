export type CompanionFlightOrigin = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export const COMPANION_FLIGHT_START = "l2-companion-flight-start";
export const COMPANION_FLIGHT_DONE = "l2-companion-flight-done";
export const COMPANION_FLIGHT_MS = 420;

let origin: CompanionFlightOrigin | null = null;

export function rememberCompanionOrigin(node: Element | null) {
  if (!node) return;
  const rect = node.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return;
  origin = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

export function peekCompanionOrigin() {
  return origin;
}

export function takeCompanionOrigin() {
  const next = origin;
  origin = null;
  return next;
}

export function beginCompanionFlightFromHome() {
  rememberCompanionOrigin(document.querySelector("[data-l2-home-face]"));
  if (!origin) return false;
  window.dispatchEvent(new Event(COMPANION_FLIGHT_START));
  return true;
}

export function companionStartFromOrigin(origin: CompanionFlightOrigin, size: { width: number; height: number }) {
  return {
    x: origin.left + (origin.width - size.width) / 2,
    y: origin.top + (origin.height - size.height) / 2,
  };
}
