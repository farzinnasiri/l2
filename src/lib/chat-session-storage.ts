import type { Id } from "../../convex/_generated/dataModel";

const ACTIVE_CHAT_SESSION_KEY = "l2.activeChatSessionId";
const ACTIVE_CHAT_MODE_KEY = "l2.activeChatMode";

export type ActiveChatMode = "chat" | "reading_lab" | "roleplay" | "guided_learning";

export function setStoredChatMode(mode: ActiveChatMode) {
  window.localStorage.setItem(ACTIVE_CHAT_MODE_KEY, mode);
}

export function clearStoredChatMode() {
  window.localStorage.removeItem(ACTIVE_CHAT_MODE_KEY);
}

export function getStoredChatMode(): ActiveChatMode {
  const mode = window.localStorage.getItem(ACTIVE_CHAT_MODE_KEY);
  return mode === "reading_lab" || mode === "roleplay" || mode === "guided_learning" ? mode : "chat";
}

export function setStoredChatSession(sessionId: Id<"chatSessions">) {
  window.localStorage.setItem(ACTIVE_CHAT_SESSION_KEY, sessionId);
}

export function getStoredChatSession(): Id<"chatSessions"> | null {
  return window.localStorage.getItem(ACTIVE_CHAT_SESSION_KEY) as Id<"chatSessions"> | null;
}

export function clearStoredChatSession() {
  window.localStorage.removeItem(ACTIVE_CHAT_SESSION_KEY);
}
