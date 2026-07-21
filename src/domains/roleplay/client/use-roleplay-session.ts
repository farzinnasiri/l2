"use client";

import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";

export function useRoleplaySession(roleplaySessionId: Id<"roleplaySessions"> | null) {
  return useQuery(
    api.domains.roleplay.interface.get,
    roleplaySessionId ? { roleplaySessionId } : "skip",
  );
}
