"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../convex/_generated/api";
import type { ConversationFocusRequest } from "@/types/conversation-focus";
import { setStoredChatMode, setStoredChatSession } from "@/lib/chat-session-storage";

export function useStartFocusedChat() {
  const router = useRouter();
  const createFocusedSession = useMutation(api.chat.createFocusedSession);
  const [isStarting, setIsStarting] = useState(false);

  const startFocusedChat = useCallback(async (focus: ConversationFocusRequest) => {
    if (isStarting) return;
    setIsStarting(true);
    try {
      const session = await createFocusedSession({ focus });
      if (!session) throw new Error("Focused chat was not created");
      setStoredChatSession(session._id);
      setStoredChatMode("chat");
      router.push("/chat");
    } catch (error) {
      console.error("Could not start focused chat", error);
      toast.error("Could not start this conversation. Please try again.");
    } finally {
      setIsStarting(false);
    }
  }, [createFocusedSession, isStarting, router]);

  return { startFocusedChat, isStarting };
}
