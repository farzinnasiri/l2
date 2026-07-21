"use client";

import { useEffect, useRef, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { roleplayCoachMessageFromDoc } from "@/domains/roleplay/client/projections";

export type RoleplayCoachToolType =
  | "meaning"
  | "build_reply"
  | "situation"
  | "draft"
  | "review_summary"
  | "retry_plan"
  | "next_move"
  | "check_draft"
  | "repair"
  | "tone";

export type RoleplayCoachQuickAction = "meaning" | "build_reply" | "situation" | "draft";

export type RoleplayCoachTool = {
  type: RoleplayCoachToolType;
  prompt: string;
};

export type RoleplayCoachConversationMessage = {
  id: string;
  role: "user" | "coach";
  content: string;
  toolType?: RoleplayCoachToolType;
  isLoading?: boolean;
};

const QUICK_ACTION_PROMPTS: Record<RoleplayCoachQuickAction, string> = {
  meaning: "What did the last in-scene message mean?",
  build_reply: "Help me build my reply. Work with my draft if I have one, and help me choose the right direction, tone, and words without writing it for me.",
  situation: "Read the whole situation: what is this conversation about, how is it going, what does the other person want, and what direction should I move toward?",
  draft: "Work on my current draft. Evaluate it against the situation, then help me improve or rewrite it in the direction that fits what I want to achieve.",
};

type UseRoleplayCoachOptions = {
  roleplaySessionId: Id<"roleplaySessions"> | null;
  currentDraft: string;
  phase: "live" | "review";
  open: boolean;
  blocked?: boolean;
  requestedAction?: RoleplayCoachQuickAction | null;
  onRequestedActionHandled?: () => void;
  requestedPrompt?: string | null;
  onRequestedPromptHandled?: () => void;
};

export function useRoleplayCoach({
  roleplaySessionId,
  currentDraft,
  phase,
  open,
  blocked = false,
  requestedAction,
  onRequestedActionHandled,
  requestedPrompt,
  onRequestedPromptHandled,
}: UseRoleplayCoachOptions) {
  const [input, setInput] = useState("");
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
      toolType: message.toolType as RoleplayCoachToolType | undefined,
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
    if (!content || !roleplaySessionId || isSending) return;
    setInput("");
    setIsSending(true);
    optimisticIdRef.current += 1;
    const optimisticId = optimisticIdRef.current;
    pendingPersistedCountRef.current = messageDocsLength ?? persistedMessages.length;
    setOptimisticMessages([
      { id: `optimistic-user-${optimisticId}`, role: "user", content, toolType },
      { id: `optimistic-l2-${optimisticId}`, role: "coach", content: "", isLoading: true },
    ]);
    try {
      await sendCoachMessage({
        clientMessageId: crypto.randomUUID(),
        roleplaySessionId,
        content,
        ...(toolType ? { toolType } : {}),
        ...(currentDraft.trim() ? { currentDraft: currentDraft.trim() } : {}),
      });
    } catch (error) {
      console.error("Failed to send L2 coach turn:", error);
      pendingPersistedCountRef.current = null;
      setOptimisticMessages([
        {
          id: `optimistic-error-${optimisticId}`,
          role: "coach",
          content: "I could not answer just now. Try again in a moment.",
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const send = async () => {
    const content = input.trim();
    if (content) await sendCoachTurn(content);
  };

  const sendTool = async (tool: RoleplayCoachTool) => {
    if (!roleplaySessionId || isSending || blocked) return;
    await sendCoachTurn(tool.prompt, tool.type);
  };

  const sendToolRef = useRef(sendTool);
  const sendCoachTurnRef = useRef(sendCoachTurn);

  useEffect(() => {
    sendToolRef.current = sendTool;
    sendCoachTurnRef.current = sendCoachTurn;
  });

  useEffect(() => {
    if (!requestedAction || phase !== "live" || !open || isSending || blocked) return;
    onRequestedActionHandled?.();
    void sendToolRef.current({
      type: requestedAction,
      prompt: QUICK_ACTION_PROMPTS[requestedAction],
    });
  }, [blocked, isSending, onRequestedActionHandled, open, phase, requestedAction]);

  useEffect(() => {
    if (!requestedPrompt || !open || isSending || blocked) return;
    onRequestedPromptHandled?.();
    void sendCoachTurnRef.current(requestedPrompt);
  }, [blocked, isSending, onRequestedPromptHandled, open, requestedPrompt]);

  return {
    input,
    setInput,
    isSending,
    messages,
    send,
    sendTool,
  };
}
