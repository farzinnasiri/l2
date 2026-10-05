"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationGoal } from "../conversation-goal";

export function useConversationGoalCompletion(goal: ConversationGoal | null) {
  const previous = useRef<{
    id: string;
    status: ConversationGoal["status"];
  } | null>(null);
  const [completion, setCompletion] = useState<{
    id: string;
    message: string;
  } | null>(null);
  const id = goal?.id;
  const status = goal?.status;
  const message = goal?.completionMessage;

  useEffect(() => {
    const before = previous.current;
    previous.current = id && status ? { id, status } : null;
    if (
      before?.id === id &&
      (before?.status === "active" || before?.status === "paused") &&
      status === "completed" &&
      id &&
      message
    ) {
      setCompletion({ id, message });
    } else if (before?.id !== id) {
      setCompletion(null);
    }
  }, [id, status, message]);

  useEffect(() => {
    if (!completion) return;
    const timer = setTimeout(() => setCompletion(null), 6000);
    return () => clearTimeout(timer);
  }, [completion]);

  return completion;
}
