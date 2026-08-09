"use client";

import { useMemo, useState } from "react";
import { useAction } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Doc, Id } from "../../../../convex/_generated/dataModel";
import type { GuidedLearningDifficulty } from "@/domains/guided-learning/model";
import type { LearningTarget } from "@/domains/guided-learning/learning-target";
import {
  customLearningTarget,
  DEFAULT_LEARNING_TARGET,
  LEARNING_TARGET_CATEGORIES,
} from "@/domains/guided-learning/learning-target-catalog";

export type GuidedLearningSetupStage = "category" | "target" | "difficulty" | "review" | "starting";

export function useGuidedLearningSetup({
  coachSessionId,
  initialTarget,
  learningActivityId,
  onStarted,
}: {
  coachSessionId: Id<"coachSessions">;
  initialTarget?: LearningTarget;
  learningActivityId?: Id<"masteryMissions">;
  onStarted: (sessionId: Id<"guidedLearningSessions">, coachSessionId: Id<"coachSessions">) => void;
}) {
  const startSession = useAction(api.domains.guided_learning.actions_interface.start);
  const [stage, setStage] = useState<GuidedLearningSetupStage>(initialTarget ? "review" : "category");
  const [categoryId, setCategoryId] = useState(initialTarget?.categoryId ?? LEARNING_TARGET_CATEGORIES[0].id);
  const [selectedTarget, setSelectedTarget] = useState<LearningTarget | null>(
    initialTarget?.id === "custom" ? null : initialTarget ?? DEFAULT_LEARNING_TARGET,
  );
  const [customTarget, setCustomTarget] = useState(initialTarget?.id === "custom" ? initialTarget.label : "");
  const [difficulty, setDifficulty] = useState<GuidedLearningDifficulty>("adaptive");
  const [error, setError] = useState<string | null>(null);
  const selectedCategory = useMemo(
    () => LEARNING_TARGET_CATEGORIES.find((category) => category.id === categoryId) ?? LEARNING_TARGET_CATEGORIES[0],
    [categoryId],
  );
  const resolvedTarget = customTarget.trim() ? customLearningTarget(customTarget) : selectedTarget;

  const start = async () => {
    if (!resolvedTarget) return;
    setStage("starting");
    setError(null);
    try {
      const session = await startSession({
        coachSessionId,
        target: resolvedTarget,
        difficulty,
        learningActivityId: learningActivityId,
        clientRequestId: crypto.randomUUID(),
      }) as Doc<"guidedLearningSessions"> | null;
      if (!session?.coachSessionId) throw new Error("L2 could not establish the coach session.");
      onStarted(session._id, session.coachSessionId);
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "";
      setError(message.includes("OPENAI_API_KEY")
        ? "Learn with L2 needs the OpenAI API key in the active Convex environment."
        : "L2 could not start this session. Please try again.");
      setStage("review");
    }
  };

  return {
    stage,
    setStage,
    categoryId,
    setCategoryId,
    selectedTarget,
    setSelectedTarget,
    customTarget,
    setCustomTarget,
    difficulty,
    setDifficulty,
    error,
    selectedCategory,
    resolvedTarget,
    start,
  };
}
