"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { L2Expression } from "@/platform/sensory/model";
import {
  expressionSequenceFor,
  L2_EXPRESSION_EVENT_NAME,
  type L2ExpressionEvent,
  type L2ExpressionEventDetail,
} from "@/platform/sensory/expression-events";

export function useL2ExpressionSequence({
  target,
  settleExpression,
  initialEvent,
}: {
  target: string;
  settleExpression: L2Expression;
  initialEvent?: L2ExpressionEvent;
}) {
  const [expression, setExpression] = useState<L2Expression>(settleExpression);
  const timersRef = useRef<number[]>([]);
  const runningRef = useRef(false);
  const playRef = useRef<(event: L2ExpressionEvent, finalExpression?: L2Expression) => void>(() => undefined);

  const cancel = useCallback(() => {
    timersRef.current.forEach(window.clearTimeout);
    timersRef.current = [];
    runningRef.current = false;
  }, []);

  const play = useCallback((event: L2ExpressionEvent, finalExpression = settleExpression) => {
    cancel();
    const sequence = expressionSequenceFor(event, finalExpression);
    if (!sequence.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setExpression(sequence.at(-1)?.expression ?? finalExpression);
      return;
    }

    runningRef.current = true;
    if (sequence.length === 1) runningRef.current = false;
    let elapsed = 0;
    sequence.forEach((step, index) => {
      if (index === 0) {
        setExpression(step.expression);
        return;
      }
      elapsed += sequence[index - 1]?.holdMs ?? 0;
      timersRef.current.push(window.setTimeout(() => {
        setExpression(step.expression);
        if (index === sequence.length - 1) runningRef.current = false;
      }, elapsed));
    });
  }, [cancel, settleExpression]);
  useEffect(() => {
    playRef.current = play;
  }, [play]);

  useEffect(() => {
    const handleEvent = (rawEvent: Event) => {
      const detail = (rawEvent as CustomEvent<L2ExpressionEventDetail>).detail;
      if (!detail || (detail.target && detail.target !== target)) return;
      play(detail.event, detail.settleExpression ?? settleExpression);
    };
    window.addEventListener(L2_EXPRESSION_EVENT_NAME, handleEvent);
    return () => {
      window.removeEventListener(L2_EXPRESSION_EVENT_NAME, handleEvent);
      cancel();
    };
  }, [cancel, play, settleExpression, target]);

  useEffect(() => {
    if (!initialEvent) return;
    const timer = window.setTimeout(() => playRef.current(initialEvent, settleExpression), 0);
    return () => window.clearTimeout(timer);
    // The arrival sequence should run once per mount, not whenever its settled state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEvent]);

  useEffect(() => {
    if (!runningRef.current) setExpression(settleExpression);
  }, [settleExpression]);

  return expression;
}
