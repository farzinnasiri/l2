"use client";

import { useEffect, useRef, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { roleplayCoachMessageFromDoc } from "@/domains/roleplay/client/projections";

export type RoleplayCoachToolType =
  | "review_summary"
  | "retry_plan";

export type RoleplayCoachTool = {
  type: RoleplayCoachToolType;
  prompt: string;
};

export type RoleplayCoachConversationMessage = {
  id: string;
  role: "user" | "coach";
  content: string;
  toolType?: string;
  isLoading?: boolean;
};

type UseRoleplayCoachOptions = {
  roleplaySessionId: Id<"roleplaySessions"> | null;
  currentDraft: string;
  blocked?: boolean;
};

export function useRoleplayCoach({
  roleplaySessionId,
  currentDraft,
  blocked = false,
}: UseRoleplayCoachOptions) {
  const [isSending, setIsSending] = useState(false);
  const [optimisticMessages, setOptimisticMessages] = useState<RoleplayCoachConversationMessage[]>([]);
  const optimisticIdRef = useRef(0);
  const pendingPersistedCountRef = useRef<number | null>(null);
  const sendCoachMessage = useAction(api.domains.roleplay.actions_interface.sendCoachMessage);
  const messageDocs = useQuery(
    api.domains.roleplay.interface.listCoachMessages,
    roleplaySessionId ? { roleplaySessionId } : "skip",
  );
  const messageDocsLength = messageDocs?.length;
  const persistedMessages: RoleplayCoachConversationMessage[] = (messageDocs ?? []).map((doc) => {
    const message = roleplayCoachMessageFromDoc(doc);
    return {
      id: message.id,
      role: message.role,
      content: message.content,
      toolType: message.toolType,
    };
  });
  const messages = [...persistedMessages, ...optimisticMessages];

  useEffect(() => {
    pendingPersistedCountRef.current = null;
    setOptimisticMessages([]);
  }, [roleplaySessionId]);

  useEffect(() => {
    if (messageDocsLength === undefined || optimisticMessages.length === 0) return;
    const pendingCount = pendingPersistedCountRef.current;
    if (pendingCount === null || messageDocsLength <= pendingCount) return;
    pendingPersistedCountRef.current = null;
    setOptimisticMessages([]);
  }, [messageDocsLength, optimisticMessages.length]);

  const sendCoachTurn = async (content: string, toolType?: RoleplayCoachToolType) => {
    if (!content || !roleplaySessionId || isSending) return false;
    setIsSending(true);
    optimisticIdRef.current += 1;
    const optimisticId = optimisticIdRef.current;
    pendingPersistedCountRef.current = messageDocsLength ?? persistedMessages.length;
    setOptimisticMessages([
      { id: `optimistic-user-${optimisticId}`, role: "user", content, toolType },
      { id: `optimistic-l2-${optimisticId}`, role: "coach", content: "", toolType, isLoading: true },
    ]);
    try {
      await sendCoachMessage({
        clientMessageId: crypto.randomUUID(),
        roleplaySessionId,
        content,
        ...(toolType ? { toolType } : {}),
        ...(currentDraft.trim() ? { currentDraft: currentDraft.trim() } : {}),
      });
      return true;
    } catch (error) {
      console.error("Failed to send L2 coach turn:", error);
      pendingPersistedCountRef.current = null;
      setOptimisticMessages([
        {
          id: `optimistic-error-${optimisticId}`,
          role: "coach",
          content: "I could not answer just now. Try again in a moment.",
          toolType,
        },
      ]);
      return false;
    } finally {
      setIsSending(false);
    }
  };

  const sendTool = async (tool: RoleplayCoachTool) => {
    if (!roleplaySessionId || isSending || blocked) return false;
    return await sendCoachTurn(tool.prompt, tool.type);
  };

  const sendPrompt = async (prompt: string) => {
    if (!prompt.trim() || !roleplaySessionId || isSending || blocked) return false;
    return await sendCoachTurn(prompt.trim());
  };

  return {
    isSending,
    messages,
    sendTool,
    sendPrompt,
  };
}
