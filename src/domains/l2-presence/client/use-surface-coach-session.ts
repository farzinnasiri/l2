"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { toast } from "sonner";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { CoachQuickAction } from "@/domains/coaching/model-runtime";
import type { CoachSurfaceRef } from "@/domains/l2-presence/model";
import type { L2Expression } from "@/platform/sensory/model";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { isCoachAllowanceExhausted } from "@/domains/coaching/client/transient-action-retry";

export type SurfaceCoachMessage = {
  id: string;
  speaker: "learner" | "l2";
  text: string;
  expression?: L2Expression;
  pending?: boolean;
};

export function resolvePendingSurfaceCoachMessages(
  messages: SurfaceCoachMessage[],
  learnerMessageId: string,
  coachMessageId: string,
  result: {
    userMessage: { content: string };
    assistantMessage: { content: string; expression?: L2Expression };
  },
) {
  return messages.map((message) => {
    if (message.id === learnerMessageId) {
      return { ...message, text: result.userMessage.content };
    }
    if (message.id === coachMessageId) {
      return {
        ...message,
        text: result.assistantMessage.content,
        expression: result.assistantMessage.expression,
        pending: false,
      };
    }
    return message;
  });
}

type RetryableTurn = {
  scopeKey: string;
  content: string;
  quickAction?: CoachQuickAction;
  clientTurnId: string;
  expectedTurnCount: number;
  surface: CoachSurfaceRef;
};

function surfaceCoachErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/unavailable|no longer available|stale|does not match/i.test(message)) {
    return "This page context changed or is no longer available. Check the current page and try again.";
  }
  if (isCoachAllowanceExhausted(error)) {
    return "Your coach allowance is used up for today.";
  }
  if (/not attached to a product surface|session is unavailable/i.test(message)) {
    return "This coach conversation expired. Try sending again to start a fresh one.";
  }
  return "Your message was not sent. Try again.";
}

export function useSurfaceCoachSession({
  scopeKey,
  surface,
}: {
  scopeKey: string;
  surface: CoachSurfaceRef;
}) {
  const { learningProfileId } = useLanguage();
  const createSession = useMutation(api.domains.coaching.interface.createSurfaceGeneral);
  const sendTurn = useAction(api.domains.coaching.actions_interface.sendTurn);
  const [coachSessionId, setCoachSessionId] = useState<Id<"coachSessions"> | null>(null);
  const [turnCount, setTurnCount] = useState(0);
  const [messages, setMessages] = useState<SurfaceCoachMessage[]>([]);
  const [responding, setResponding] = useState(false);
  const sessionIdRef = useRef<Id<"coachSessions"> | null>(null);
  const creationRef = useRef<Promise<Id<"coachSessions"> | null> | null>(null);
  const scopeRef = useRef(scopeKey);
  const retryRef = useRef<RetryableTurn | null>(null);

  useEffect(() => {
    scopeRef.current = scopeKey;
    sessionIdRef.current = null;
    creationRef.current = null;
    retryRef.current = null;
    setCoachSessionId(null);
    setTurnCount(0);
    setMessages([]);
    setResponding(false);
  }, [learningProfileId, scopeKey]);

  const ensureSession = useCallback(async () => {
    if (sessionIdRef.current) return sessionIdRef.current;
    if (!learningProfileId) return null;
    if (creationRef.current) return await creationRef.current;
    const requestedScope = scopeRef.current;
    const pending = createSession({ learningProfileId }).then((session) => {
      if (!session || scopeRef.current !== requestedScope) return null;
      sessionIdRef.current = session.id;
      setCoachSessionId(session.id);
      setTurnCount(session.turnCount);
      return session.id;
    }).finally(() => {
      if (scopeRef.current === requestedScope) creationRef.current = null;
    });
    creationRef.current = pending;
    return await pending;
  }, [createSession, learningProfileId]);

  const send = useCallback(async (text: string, quickAction?: CoachQuickAction) => {
    const content = text.trim();
    if (!content || responding) return false;
    const requestedScope = scopeRef.current;
    const retry = retryRef.current;
    const canRetry = retry
      && retry.scopeKey === requestedScope
      && retry.content === content
      && retry.quickAction === quickAction;
    const clientTurnId = canRetry ? retry.clientTurnId : crypto.randomUUID();
    const expectedTurnCount = canRetry ? retry.expectedTurnCount : turnCount;
    const requestedSurface = canRetry ? retry.surface : surface;
    const learnerMessageId = `pending-user:${clientTurnId}`;
    const coachMessageId = `pending-l2:${clientTurnId}`;
    setResponding(true);
    setMessages((current) => [
      ...current,
      { id: learnerMessageId, speaker: "learner", text: content },
      { id: coachMessageId, speaker: "l2", text: "", pending: true },
    ]);

    try {
      const sessionId = coachSessionId ?? await ensureSession();
      if (!sessionId || scopeRef.current !== requestedScope) {
        throw new Error("Coach session is unavailable");
      }
      const result = await sendTurn({
        coachSessionId: sessionId,
        clientTurnId,
        expectedTurnCount,
        content,
        surface: requestedSurface,
        ...(quickAction ? { quickAction } : {}),
      });
      if (scopeRef.current !== requestedScope) return true;
      if (!result.userMessage || !result.assistantMessage) throw new Error("Coach response was not saved");
      setMessages((current) => resolvePendingSurfaceCoachMessages(
        current,
        learnerMessageId,
        coachMessageId,
        {
          userMessage: result.userMessage!,
          assistantMessage: result.assistantMessage!,
        },
      ));
      setTurnCount(result.turnCount);
      retryRef.current = null;
      return true;
    } catch (error) {
      if (scopeRef.current === requestedScope) {
        retryRef.current = {
          scopeKey: requestedScope,
          content,
          ...(quickAction ? { quickAction } : {}),
          clientTurnId,
          expectedTurnCount,
          surface: requestedSurface,
        };
        setMessages((current) => current.filter((message) => (
          message.id !== learnerMessageId && message.id !== coachMessageId
        )));
        toast.error(surfaceCoachErrorMessage(error));
      }
      return false;
    } finally {
      if (scopeRef.current === requestedScope) setResponding(false);
    }
  }, [coachSessionId, ensureSession, responding, sendTurn, surface, turnCount]);

  return {
    coachSessionId,
    messages,
    responding,
    send,
  };
}
