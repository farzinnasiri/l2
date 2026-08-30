"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type OverlayRequest = { id: string; priority: number };
type OverlayRegistration = { id: string; priorityKey: string };

type AutoOverlayContextValue = {
  activeId: string | null;
  visitConsumed: boolean;
  lockedId: string | null;
  request: (request: OverlayRegistration) => void;
  cancel: (id: string) => void;
  consume: (id: string) => void;
  complete: (id: string) => void;
};

const AutoOverlayContext = createContext<AutoOverlayContextValue | null>(null);

export function highestPriorityOverlay(requests: readonly OverlayRequest[]) {
  return [...requests].sort((left, right) =>
    right.priority - left.priority || left.id.localeCompare(right.id))[0]?.id ?? null;
}

export function activeOverlay(
  requests: readonly OverlayRequest[],
  visitConsumed: boolean,
  lockedId: string | null,
) {
  if (lockedId) return lockedId;
  return visitConsumed ? null : highestPriorityOverlay(requests);
}

export function AutoOverlayProvider({
  children,
  priorities,
}: {
  children: ReactNode;
  priorities: Readonly<Record<string, number>>;
}) {
  const [requests, setRequests] = useState<Record<string, number>>({});
  const [visitConsumed, setVisitConsumed] = useState(false);
  const [lockedId, setLockedId] = useState<string | null>(null);
  const request = useCallback((next: OverlayRegistration) => {
    const priority = priorities[next.priorityKey];
    if (priority === undefined) {
      throw new Error(`No automatic overlay priority is configured for ${next.priorityKey}`);
    }
    setRequests((current) => current[next.id] === priority
      ? current
      : { ...current, [next.id]: priority });
  }, [priorities]);
  const cancel = useCallback((id: string) => {
    setRequests((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);
  const consume = useCallback((id: string) => {
    setVisitConsumed(true);
    setLockedId(id);
  }, []);
  const complete = useCallback((id: string) => {
    cancel(id);
    setVisitConsumed(true);
    setLockedId((current) => current === id ? null : current);
  }, [cancel]);
  const activeId = activeOverlay(
    Object.entries(requests).map(([id, priority]) => ({ id, priority })),
    visitConsumed,
    lockedId,
  );
  const value = useMemo(() => ({
    activeId,
    visitConsumed,
    lockedId,
    request,
    cancel,
    consume,
    complete,
  }), [activeId, cancel, complete, consume, lockedId, request, visitConsumed]);

  return <AutoOverlayContext.Provider value={value}>{children}</AutoOverlayContext.Provider>;
}

export function useAutoOverlay(id: string, eligible: boolean, priorityKey: string) {
  const context = useContext(AutoOverlayContext);
  if (!context) throw new Error("useAutoOverlay must be used within AutoOverlayProvider");
  const { activeId, cancel, complete, consume, request, visitConsumed } = context;

  useEffect(() => {
    if (!eligible) {
      cancel(id);
      return;
    }
    request({ id, priorityKey });
    return () => cancel(id);
  }, [cancel, eligible, id, priorityKey, request]);

  const consumeOverlay = useCallback(() => consume(id), [consume, id]);
  const completeOverlay = useCallback(() => complete(id), [complete, id]);

  return {
    granted: activeId === id,
    visitConsumed,
    consume: consumeOverlay,
    complete: completeOverlay,
  };
}
