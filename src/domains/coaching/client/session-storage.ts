import type { Id } from "../../../../convex/_generated/dataModel";

const ACTIVE_COACH_SESSION_KEY = "l2.activeCoachSessionId";
const ACTIVE_COACH_MODE_KEY = "l2.activeCoachSessionMode";
const LEGACY_CHAT_SESSION_KEY = "l2.activeChatSessionId";
const LEGACY_CHAT_MODE_KEY = "l2.activeChatMode";
const LEGACY_ROLEPLAY_SESSION_KEY = "l2.activeRoleplaySessionId";

export type ActiveCoachMode = "general" | "reading_lab" | "roleplay" | "guided_learning";

export function setStoredCoachMode(mode: ActiveCoachMode) {
  window.localStorage.setItem(ACTIVE_COACH_MODE_KEY, mode);
}

export function clearStoredCoachMode() {
  window.localStorage.removeItem(ACTIVE_COACH_MODE_KEY);
  window.localStorage.removeItem(LEGACY_CHAT_MODE_KEY);
}

export function getStoredCoachMode(): ActiveCoachMode {
  const mode = window.localStorage.getItem(ACTIVE_COACH_MODE_KEY);
  return mode === "reading_lab" || mode === "roleplay" || mode === "guided_learning" ? mode : "general";
}

export function setStoredCoachSession(coachSessionId: Id<"coachSessions">) {
  window.localStorage.setItem(ACTIVE_COACH_SESSION_KEY, coachSessionId);
  window.localStorage.removeItem(LEGACY_CHAT_SESSION_KEY);
}

export function getStoredCoachSession(): Id<"coachSessions"> | null {
  return window.localStorage.getItem(ACTIVE_COACH_SESSION_KEY) as Id<"coachSessions"> | null;
}

export function clearStoredCoachSession() {
  window.localStorage.removeItem(ACTIVE_COACH_SESSION_KEY);
  window.localStorage.removeItem(LEGACY_CHAT_SESSION_KEY);
  window.localStorage.removeItem(LEGACY_ROLEPLAY_SESSION_KEY);
}
