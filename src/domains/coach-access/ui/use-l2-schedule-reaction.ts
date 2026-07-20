"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { L2Expression } from "@/platform/sensory/l2-face/l2-face";

function commitmentReaction(days: number): L2Expression {
  if (days >= 7) return "surprised";
  if (days >= 6) return "wideEyed";
  if (days >= 4) return "excited";
  return "happy";
}

export function useL2ScheduleReaction(scheduleComplete: boolean) {
  const completeRef = useRef(scheduleComplete);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [expression, setExpression] = useState<L2Expression>(scheduleComplete ? "happy" : "thinking");

  useEffect(() => {
    completeRef.current = scheduleComplete;
    if (!settleTimer.current) {
      setExpression(scheduleComplete ? "happy" : "thinking");
    }
  }, [scheduleComplete]);

  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  const react = useCallback((nextExpression: L2Expression, duration = 650) => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    setExpression(nextExpression);
    settleTimer.current = setTimeout(() => {
      settleTimer.current = null;
      setExpression(completeRef.current ? "happy" : "thinking");
    }, duration);
  }, []);

  return {
    expression,
    reactToCommitment: useCallback((days: number) => react(commitmentReaction(days)), [react]),
    reactToSelection: useCallback((willBeComplete: boolean) => react(willBeComplete ? "happy" : "thinking", 500), [react]),
    reactToRemoval: useCallback(() => react("confused", 500), [react]),
    reactToReminder: useCallback((enabled: boolean) => react(enabled ? "winking" : "neutral", 550), [react]),
    reactToSave: useCallback(() => react("excited", 900), [react]),
  };
}
