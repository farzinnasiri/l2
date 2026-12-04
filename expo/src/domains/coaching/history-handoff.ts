import { router } from 'expo-router';
import type { Id } from '@backend/_generated/dataModel';

type SessionId = Id<'coachSessions'>;
type Handlers = { open: (id: SessionId) => void; removed: (id: SessionId) => void };

/**
 * Session history lives in the desktop sidebar, outside any conversation. The
 * focused coaching workspace takes over opening and deleting sessions so its
 * draft and pending turn are reset the same way as from its own controls.
 */
let workspace: Handlers | null = null;

export function registerHistoryWorkspace(handlers: Handlers) {
  workspace = handlers;
  return () => { if (workspace === handlers) workspace = null; };
}

export function openSessionFromHistory(id: SessionId) {
  if (workspace) workspace.open(id);
  else router.push({ pathname: '/chat', params: { coachSessionId: id, fromHome: '1' } });
}

export function sessionRemovedFromHistory(id: SessionId) {
  workspace?.removed(id);
}
