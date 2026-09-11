"use client";

import { useEffect, useRef, useState } from "react";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { RoleplayActivityLaunch } from "@/domains/learning-plan/model";
import type {
  RoleplayCastMode,
  RoleplayDifficulty,
  RoleplayPressure,
} from "@/domains/roleplay/model";
import type { LearningTarget } from "@/domains/guided-learning/learning-target";
import {
  customLearningTarget,
  DEFAULT_LEARNING_TARGET,
  LEARNING_TARGET_CATEGORIES,
} from "@/domains/guided-learning/learning-target-catalog";
import { pickSituationVariation, pickSurpriseSituation } from "@/domains/roleplay/surprise-situations";
import { createLatestRequestGate } from "@/domains/coaching/client/latest-request";

export type RoleplaySuggestionResult = { ok: true } | { ok: false; stale?: boolean };

type SituationBucket = {
  id: string;
  label: string;
  scenes: Array<{ id: string; title: string; seed: string }>;
};
type DifficultyOption = { id: RoleplayDifficulty; label: string; pressure: RoleplayPressure };
type CastOption = { id: RoleplayCastMode; label: string };
export type RoleplaySetupStage = "choose" | "generating";
export type RoleplayEntryPath = "situation" | "skill";
export type SituationSuggestionAction = "surprise" | "remix" | "shape" | null;

export function useRoleplaySetup({
  coachSessionId,
  onStarted,
  preset,
  learningActivityId,
  initialLearningFocus,
  situationBuckets,
  difficultyOptions,
  castOptions,
}: {
  coachSessionId: Id<"coachSessions">;
  onStarted: (roleplaySessionId: Id<"roleplaySessions">, coachSessionId: Id<"coachSessions">) => void;
  preset?: RoleplayActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
  initialLearningFocus?: LearningTarget;
  situationBuckets: SituationBucket[];
  difficultyOptions: DifficultyOption[];
  castOptions: CastOption[];
}) {
  const generateScenario = useAction(api.domains.roleplay.actions_interface.generateScenario);
  const suggestSituation = useAction(api.domains.roleplay.actions_interface.suggestSituation);
  const startRoleplay = useMutation(api.domains.roleplay.interface.start);
  const [stage, setStage] = useState<RoleplaySetupStage>("choose");
  const [entryPath, setEntryPath] = useState<RoleplayEntryPath>(initialLearningFocus ? "skill" : "situation");
  const [bucketId, setBucketId] = useState("food");
  const [selectedSceneId, setSelectedSceneId] = useState("busy_counter");
  const [customSituation, setCustomSituation] = useState(preset?.situation ?? "");
  const [skillCategoryId, setSkillCategoryId] = useState(initialLearningFocus?.categoryId ?? DEFAULT_LEARNING_TARGET.categoryId);
  const [skillId, setSkillId] = useState(initialLearningFocus?.id ?? DEFAULT_LEARNING_TARGET.id);
  const [customSkill, setCustomSkill] = useState(initialLearningFocus?.id === "custom" ? initialLearningFocus.label : "");
  const [difficulty, setDifficulty] = useState<RoleplayDifficulty>(preset?.difficulty ?? "adaptive");
  const [randomCast] = useState<RoleplayCastMode>(() => castOptions[Math.floor(Math.random() * castOptions.length)]?.id ?? "multi");
  const [explicitCast, setExplicitCast] = useState<RoleplayCastMode | null>(preset?.castMode ?? null);
  const [showAdjust, setShowAdjust] = useState(false);
  const [suggestionAction, setSuggestionAction] = useState<SituationSuggestionAction>(null);
  const [error, setError] = useState<string | null>(null);
  const suggestionGateRef = useRef(createLatestRequestGate());
  const selectedBucket = situationBuckets.find((bucket) => bucket.id === bucketId) ?? situationBuckets[1];
  const selectedScene = selectedBucket.scenes.find((scene) => scene.id === selectedSceneId) ?? selectedBucket.scenes[0];
  const selectedDifficulty = difficultyOptions.find((option) => option.id === difficulty) ?? difficultyOptions[1];
  const selectedSkillCategory = LEARNING_TARGET_CATEGORIES.find((category) => category.id === skillCategoryId) ?? LEARNING_TARGET_CATEGORIES[0];
  const selectedSkill = selectedSkillCategory.targets.find((skill) => skill.id === skillId) ?? selectedSkillCategory.targets[0] ?? DEFAULT_LEARNING_TARGET;
  const learningFocus: LearningTarget | undefined = entryPath === "skill"
    ? initialLearningFocus && !customSkill.trim() && initialLearningFocus.id === skillId
      ? initialLearningFocus
      : customSkill.trim()
        ? customLearningTarget(customSkill)
        : selectedSkill
    : undefined;
  const castMode = explicitCast ?? randomCast;
  const selectedCast = castOptions.find((option) => option.id === castMode) ?? castOptions[1];
  const trimmedCustomSituation = customSituation.trim();
  const isSuggesting = suggestionAction !== null;
  const situationForGeneration = learningFocus
    ? `Create a realistic situation where the participant needs to ${learningFocus.outcome.toLowerCase()}`
    : trimmedCustomSituation || selectedScene.seed;
  const situationLabel = learningFocus?.label ?? (trimmedCustomSituation || selectedScene.title);
  const setupSummary = `${selectedDifficulty.label} · ${explicitCast ? selectedCast.label : "Auto scene shape"}`;

  useEffect(() => () => suggestionGateRef.current.invalidate(), []);

  const cancelSuggestions = () => {
    suggestionGateRef.current.invalidate();
    setSuggestionAction(null);
  };

  const selectBucket = (nextBucketId: string) => {
    const nextBucket = situationBuckets.find((bucket) => bucket.id === nextBucketId);
    if (!nextBucket) return;
    cancelSuggestions();
    setBucketId(nextBucket.id);
    setSelectedSceneId(nextBucket.scenes[0]?.id ?? "");
    setCustomSituation("");
  };

  const start = async () => {
    setStage("generating");
    setError(null);
    try {
      const generated = await generateScenario({
        clientRequestId: crypto.randomUUID(),
        coachSessionId,
        situation: situationForGeneration,
        learningFocus,
        pressure: preset?.pressure ?? selectedDifficulty.pressure,
        difficulty,
        castMode,
        learningActivityId: learningActivityId,
      });
      if (!generated?.coachSessionId) throw new Error("Could not establish the coach session.");
      const started = await startRoleplay({ roleplaySessionId: generated._id });
      if (!started) throw new Error("Could not start roleplay.");
      onStarted(generated._id, generated.coachSessionId);
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : "Roleplay generation failed.");
      setStage("choose");
    }
  };

  const requestSituation = async (
    action: Exclude<SituationSuggestionAction, null>,
    request: { bucket?: string; baseSituation: string; variation?: { timing: string; socialContext: string; friction: string } },
  ): Promise<RoleplaySuggestionResult> => {
    const pending = suggestionGateRef.current.start();
    setSuggestionAction(action);
    setError(null);
    try {
      const nextSituation = await suggestSituation({
        clientRequestId: crypto.randomUUID(),
        coachSessionId,
        mode: action,
        bucket: request.bucket,
        baseSituation: request.baseSituation,
        variation: request.variation,
      });
      if (!pending.isCurrent()) return { ok: false, stale: true };
      setCustomSituation(nextSituation);
      return { ok: true };
    } catch (suggestionError) {
      if (!pending.isCurrent()) return { ok: false, stale: true };
      setError(suggestionError instanceof Error ? suggestionError.message : "Could not shape this roleplay moment.");
      return { ok: false };
    } finally {
      if (pending.isCurrent()) setSuggestionAction(null);
    }
  };

  return {
    stage,
    entryPath,
    setEntryPath,
    bucketId,
    selectedSceneId,
    setSelectedSceneId,
    customSituation,
    setCustomSituation,
    skillCategoryId,
    setSkillCategoryId,
    skillId,
    setSkillId,
    customSkill,
    setCustomSkill,
    difficulty,
    setDifficulty,
    explicitCast,
    setExplicitCast,
    showAdjust,
    setShowAdjust,
    suggestionAction,
    error,
    selectedBucket,
    selectedSkillCategory,
    trimmedCustomSituation,
    isSuggesting,
    situationLabel,
    setupSummary,
    cancelSuggestions,
    selectBucket,
    start,
    surprise: () => {
      const surprise = pickSurpriseSituation(situationBuckets);
      return requestSituation("surprise", {
        bucket: surprise.bucket.label,
        baseSituation: surprise.scene.seed,
        variation: surprise.variation,
      });
    },
    remix: () => requestSituation("remix", {
      bucket: selectedBucket.label,
      baseSituation: selectedScene.seed,
      variation: pickSituationVariation(),
    }),
    shapeCustom: () => trimmedCustomSituation
      ? requestSituation("shape", { baseSituation: trimmedCustomSituation })
      : Promise.resolve(),
  };
}
