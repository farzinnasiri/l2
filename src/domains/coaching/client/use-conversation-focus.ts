"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { ConversationFocusPreview, ConversationFocusRequest } from "@/domains/coaching/model-focus";
import { CONVERSATION_FOCUS_LIMITS } from "@/domains/coaching/policy";

export function useConversationFocus({
  authenticated,
  coachSessionId,
  belongsToActiveProfile,
  coachAvailable,
}: {
  authenticated: boolean;
  coachSessionId: Id<"coachSessions"> | null;
  belongsToActiveProfile: boolean;
  coachAvailable: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const openingRequestRef = useRef<number | null>(null);
  const openFocusedGeneral = useAction(api.domains.coaching.actions_interface.openFocusedGeneral);
  const removeFocusMutation = useMutation(api.domains.coaching.interface.removeConversationFocus);
  const setFocusMutation = useMutation(api.domains.coaching.interface.setConversationFocus);
  const dismissOpeningMutation = useMutation(api.domains.coaching.interface.dismissFocusedOpening);
  const focusQuery = useQuery(
    api.domains.coaching.interface.getConversationFocus,
    authenticated && coachSessionId && belongsToActiveProfile
      ? { coachSessionId }
      : "skip",
  );
  const focus = (focusQuery ?? null) as ConversationFocusPreview | null;
  const activeFocus = focus?.status === "active" ? focus : null;

  useEffect(() => {
    if (coachAvailable || !activeFocus || !coachSessionId) return;
    void removeFocusMutation({ coachSessionId }).catch((error) => {
      console.error("Could not clear conversation focus outside a coach availability window", error);
    });
  }, [activeFocus, coachAvailable, coachSessionId, removeFocusMutation]);

  useEffect(() => {
    if (!coachSessionId || !activeFocus || activeFocus.openingStatus !== "pending") return;
    const attachedAt = activeFocus.attachedAt;
    const requestOpening = () => {
      openingRequestRef.current = attachedAt;
      void openFocusedGeneral({ coachSessionId }).catch((error) => {
        console.error("Could not open focused conversation", error);
      });
    };
    if (openingRequestRef.current !== attachedAt) requestOpening();
    const retry = window.setTimeout(() => {
      if (openingRequestRef.current === attachedAt) requestOpening();
    }, CONVERSATION_FOCUS_LIMITS.openingClaimLeaseMs + 1_000);
    return () => window.clearTimeout(retry);
  }, [activeFocus, coachSessionId, openFocusedGeneral]);

  const remove = useCallback(async () => {
    if (!coachSessionId || busy) return;
    setBusy(true);
    try {
      await removeFocusMutation({ coachSessionId });
      toast.success("Conversation focus removed");
    } catch (error) {
      console.error("Could not remove conversation focus", error);
      toast.error("Could not remove the focus");
    } finally {
      setBusy(false);
    }
  }, [busy, coachSessionId, removeFocusMutation]);

  const set = useCallback(async (nextFocus: ConversationFocusRequest) => {
    if (!coachSessionId) return null;
    return await setFocusMutation({ coachSessionId, focus: nextFocus });
  }, [coachSessionId, setFocusMutation]);

  const dismissOpening = useCallback(async () => {
    if (!coachSessionId) return;
    await dismissOpeningMutation({ coachSessionId });
  }, [coachSessionId, dismissOpeningMutation]);

  const retryOpening = useCallback(async () => {
    if (!coachSessionId) return;
    await openFocusedGeneral({ coachSessionId });
  }, [coachSessionId, openFocusedGeneral]);

  return { focus, activeFocus, busy, remove, set, dismissOpening, retryOpening };
}
