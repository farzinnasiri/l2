"use client";

import { useEffect, useRef, useState } from "react";

const REVIEW_SETTLING_DELAY_MS = 1_600;
const REVIEW_REVEAL_DELAY_MS = 4_200;

export type ReviewPresentationStage = "hidden" | "settling" | "ready";

export function useReviewPresentationStage(
  sessionId: string | null,
  status?: string,
): ReviewPresentationStage {
  const [stage, setStage] = useState<ReviewPresentationStage>("ready");
  const previousStatusRef = useRef<{ sessionId: string; status: string } | null>(null);

  useEffect(() => {
    if (!sessionId || !status) return;
    const previous = previousStatusRef.current;
    previousStatusRef.current = { sessionId, status };

    if (status !== "completed") {
      setStage("hidden");
      return;
    }

    const justCompleted = previous?.sessionId === sessionId && previous.status !== "completed";
    if (!justCompleted) {
      setStage("ready");
      return;
    }

    setStage("hidden");
    const settlingTimer = window.setTimeout(() => setStage("settling"), REVIEW_SETTLING_DELAY_MS);
    const revealTimer = window.setTimeout(() => setStage("ready"), REVIEW_REVEAL_DELAY_MS);
    return () => {
      window.clearTimeout(settlingTimer);
      window.clearTimeout(revealTimer);
    };
  }, [sessionId, status]);

  return stage;
}
