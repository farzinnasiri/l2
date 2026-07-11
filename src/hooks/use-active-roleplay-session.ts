"use client";

import { useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

const STORAGE_KEY = "l2.activeRoleplaySessionId";

export function readStoredRoleplaySessionId() {
  return window.localStorage.getItem(STORAGE_KEY) as Id<"roleplaySessions"> | null;
}

export function clearStoredRoleplaySessionId() {
  window.localStorage.removeItem(STORAGE_KEY);
}

export function useActiveRoleplaySession(id: Id<"roleplaySessions"> | null) {
  const session = useQuery(api.roleplay.get, id ? { roleplaySessionId: id } : "skip");

  useEffect(() => {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
  }, [id]);

  return id ? session : null;
}
