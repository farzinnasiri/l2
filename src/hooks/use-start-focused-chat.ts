"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { ConversationFocusRequest } from "@/types/conversation-focus";
import { setStoredChatMode, setStoredChatSession } from "@/lib/chat-session-storage";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

export function useStartFocusedChat() {
  const router = useRouter();
  const createFocusedSession = useMutation(api.chat.createFocusedSession);
  const { learningProfileId } = useLanguage();
  const [isStarting, setIsStarting] = useState(false);
  const inFlightRef = useRef(false);

  const startFocusedChat = useCallback(async (focus: ConversationFocusRequest) => {
    if (inFlightRef.current || !learningProfileId) return false;
    inFlightRef.current = true;
    setIsStarting(true);
    try {
      const session = await createFocusedSession({ learningProfileId, focus });
      if (!session) throw new Error("Focused chat was not created");
      setStoredChatSession(session._id);
      setStoredChatMode("chat");
      router.push("/chat");
      return true;
    } catch (error) {
      console.error("Could not start focused chat", error);
      toast.error("Could not start this conversation. Please try again.");
      return false;
    } finally {
      inFlightRef.current = false;
      setIsStarting(false);
    }
  }, [createFocusedSession, learningProfileId, router]);

  return { startFocusedChat, isStarting };
}
