import type { Id } from "../../../../convex/_generated/dataModel";

const ACTIVE_COACH_SESSION_KEY = "l2.activeCoachSessionId";
const ACTIVE_COACH_MODE_KEY = "l2.activeCoachSessionMode";

export type ActiveCoachMode = "general" | "reading_lab" | "roleplay" | "guided_learning" | "scene_description";

export function setStoredCoachMode(mode: ActiveCoachMode) {
  window.localStorage.setItem(ACTIVE_COACH_MODE_KEY, mode);
}

export function clearStoredCoachMode() {
  window.localStorage.removeItem(ACTIVE_COACH_MODE_KEY);
}

export function getStoredCoachMode(): ActiveCoachMode {
  const mode = window.localStorage.getItem(ACTIVE_COACH_MODE_KEY);
  return mode === "reading_lab" || mode === "roleplay" || mode === "guided_learning" || mode === "scene_description"
    ? mode
    : "general";
}

export function setStoredCoachSession(coachSessionId: Id<"coachSessions">) {
  window.localStorage.setItem(ACTIVE_COACH_SESSION_KEY, coachSessionId);
}

export function getStoredCoachSession(): Id<"coachSessions"> | null {
  return window.localStorage.getItem(ACTIVE_COACH_SESSION_KEY) as Id<"coachSessions"> | null;
}

export function clearStoredCoachSession() {
  window.localStorage.removeItem(ACTIVE_COACH_SESSION_KEY);
}

export function shouldHydrateCoachSessionMode(
  hydratedCoachSessionId: string | null,
  nextCoachSessionId: string,
) {
  return hydratedCoachSessionId !== nextCoachSessionId;
}
