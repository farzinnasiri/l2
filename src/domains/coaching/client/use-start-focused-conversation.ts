"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { ConversationFocusRequest } from "@/domains/coaching/model-focus";
import { setStoredCoachMode, setStoredCoachSession } from "@/domains/coaching/client/session-storage";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

export function useStartFocusedConversation() {
  const router = useRouter();
  const createFocusedSession = useMutation(api.domains.coaching.interface.createFocusedGeneral);
  const { learningProfileId } = useLanguage();
  const [isStarting, setIsStarting] = useState(false);
  const inFlightRef = useRef(false);

  const startFocusedConversation = useCallback(async (focus: ConversationFocusRequest) => {
    if (inFlightRef.current || !learningProfileId) return false;
    inFlightRef.current = true;
    setIsStarting(true);
    try {
      const session = await createFocusedSession({ learningProfileId, focus });
      if (!session) throw new Error("Focused conversation was not created");
      setStoredCoachSession(session.id);
      setStoredCoachMode("general");
      router.push("/home");
      return true;
    } catch (error) {
      console.error("Could not start focused conversation", error);
      toast.error("Could not start this conversation. Please try again.");
      return false;
    } finally {
      inFlightRef.current = false;
      setIsStarting(false);
    }
  }, [createFocusedSession, learningProfileId, router]);

  return { startFocusedConversation, isStarting };
}
