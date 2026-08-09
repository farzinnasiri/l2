"use client";

import { useState } from "react";
import { useAction } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { Image as ImageIcon, Loader2, SlidersHorizontal, Sparkles } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { SURFACE_CARD } from "@/constants/ui";
import { cn } from "@/lib/utils";
import type {
  SceneDescriptionComplexity,
  SceneDescriptionDifficulty,
} from "@/domains/scene-description/model";
import type { SceneDescriptionActivityLaunch } from "@/domains/learning-plan/model";
import {
  SESSION_SETUP_STAGE_TRANSITION,
  SESSION_SETUP_STAGE_VARIANTS,
  SessionSetupActions,
  SessionSetupChoice,
  SessionSetupProgress,
  SessionSetupSegmentedControl,
  SessionSetupShell,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";

type SceneSetupStage = "choice" | "topic" | "difficulty" | "complexity" | "review";

const SCENE_SETUP_STAGES: readonly SceneSetupStage[] = ["choice", "topic", "difficulty", "complexity", "review"];
const SCENE_PROGRESS_STEPS = ["Subject", "Language", "Scene", "Review"] as const;

const DIFFICULTIES: Array<{ id: SceneDescriptionDifficulty; label: string; hint: string }> = [
  { id: "simple", label: "Simple", hint: "Familiar details" },
  { id: "adaptive", label: "My level", hint: "A balanced stretch" },
  { id: "challenge", label: "Challenge", hint: "Richer language" },
];

const COMPLEXITIES: Array<{ id: SceneDescriptionComplexity; label: string; hint: string }> = [
  { id: "focused", label: "Focused", hint: "One clear subject" },
  { id: "layered", label: "Layered", hint: "Several relationships" },
  { id: "bustling", label: "Bustling", hint: "Many things happening" },
];

export function SceneDescriptionFlow({
  coachSessionId,
  preset,
  learningActivityId,
  onExit,
  onStarted,
}: {
  coachSessionId: Id<"coachSessions">;
  preset?: SceneDescriptionActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
  onExit: () => void;
  onStarted: (sessionId: Id<"sceneDescriptionSessions">) => void;
}) {
  const generate = useAction(api.domains.scene_description.actions_interface.generate);
  const [stage, setStage] = useState<SceneSetupStage>(preset ? "review" : "choice");
  const [topic, setTopic] = useState(preset?.topic ?? "");
  const [difficulty, setDifficulty] = useState<SceneDescriptionDifficulty>(preset?.difficulty ?? "adaptive");
  const [complexity, setComplexity] = useState<SceneDescriptionComplexity>(preset?.complexity ?? "layered");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const direction = useSessionSetupDirection(stage, SCENE_SETUP_STAGES);
  const selectedDifficulty = DIFFICULTIES.find((option) => option.id === difficulty) ?? DIFFICULTIES[1];
  const selectedComplexity = COMPLEXITIES.find((option) => option.id === complexity) ?? COMPLEXITIES[1];

  const handleBack = () => {
    if (stage === "choice") return onExit();
    const stageIndex = SCENE_SETUP_STAGES.indexOf(stage);
    setStage(SCENE_SETUP_STAGES[Math.max(0, stageIndex - 1)] ?? "choice");
  };

  const handleGenerate = async () => {
    if (isGenerating) return;
    setIsGenerating(true);
    setError(null);
    try {
      const result = await generate({
        coachSessionId,
        topic: topic.trim() || undefined,
        difficulty,
        complexity,
        learningActivityId,
        clientRequestId: crypto.randomUUID(),
      });
      if (!result) throw new Error("The scene was not created.");
      onStarted(result._id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The scene could not be created.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <SessionSetupShell onBack={handleBack} backDisabled={isGenerating}>
      {stage !== "choice" && (
        <SessionSetupProgress steps={SCENE_PROGRESS_STEPS} activeStep={SCENE_SETUP_STAGES.indexOf(stage) - 1} />
      )}

      <AnimatePresence mode="wait" custom={direction}>
        {stage === "choice" && (
          <motion.section
            key="choice"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">New scene</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              L2 will make an image, then help you describe what you notice.
            </p>

            <div className="mt-5 space-y-2">
              <SessionSetupChoice
                onClick={() => void handleGenerate()}
                disabled={isGenerating}
                emphasis="primary"
                icon={isGenerating ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                title={isGenerating ? "Creating your scene…" : "Surprise me"}
                description="L2 chooses the topic and details"
              />
              <SessionSetupChoice
                onClick={() => setStage("topic")}
                disabled={isGenerating}
                icon={<SlidersHorizontal className="size-4" />}
                title="I'll choose"
                description="Choose the subject and challenge"
              />
            </div>
            {error && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p>}
          </motion.section>
        )}

        {stage === "topic" && (
          <motion.section
            key="topic"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <div className="flex items-start gap-3">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <ImageIcon className="size-5" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold tracking-tight">What should happen?</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Give L2 a subject, place, or moment—or leave it open.</p>
              </div>
            </div>

            <label className="mt-5 block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15">
              <span className="text-sm font-semibold">Your idea</span>
              <span className="ml-2 text-xs text-muted-foreground">Optional</span>
              <textarea
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                maxLength={500}
                rows={2}
                placeholder="A train station, a family cooking, or surprise me…"
                disabled={isGenerating}
                className="mt-1 block min-h-16 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
              />
            </label>

            <SessionSetupActions onBack={() => setStage("choice")} onContinue={() => setStage("difficulty")} />
          </motion.section>
        )}

        {stage === "difficulty" && (
          <motion.section
            key="difficulty"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">How much language support?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">This changes the vocabulary and sentence challenge, not the image itself.</p>
            <div className="mt-6">
              <SessionSetupSegmentedControl
                layoutId="scene-description-difficulty"
                options={DIFFICULTIES.map((option) => ({ id: option.id, label: option.label, detail: option.hint }))}
                value={difficulty}
                onChange={setDifficulty}
              />
            </div>
            <SessionSetupActions onBack={() => setStage("topic")} onContinue={() => setStage("complexity")} />
          </motion.section>
        )}

        {stage === "complexity" && (
          <motion.section
            key="complexity"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">How much should be happening?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose how many details and relationships you want to notice.</p>
            <div className="mt-6">
              <SessionSetupSegmentedControl
                layoutId="scene-description-complexity"
                options={COMPLEXITIES.map((option) => ({ id: option.id, label: option.label, detail: option.hint }))}
                value={complexity}
                onChange={setComplexity}
              />
            </div>
            <SessionSetupActions onBack={() => setStage("difficulty")} onContinue={() => setStage("review")} continueLabel="Review" />
          </motion.section>
        )}

        {stage === "review" && (
          <motion.section
            key="review"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">Your scene</h2>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Subject</dt>
              <dd className="truncate text-right font-medium">{topic.trim() || "L2 chooses"}</dd>
              <dt className="text-muted-foreground">Language</dt>
              <dd className="text-right font-medium">{selectedDifficulty.label}</dd>
              <dt className="text-muted-foreground">Scene</dt>
              <dd className="text-right font-medium">{selectedComplexity.label}</dd>
              <dt className="text-muted-foreground">Visual style</dt>
              <dd className="text-right font-medium">Chosen by L2</dd>
            </dl>
            {error && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p>}
            <SessionSetupActions
              onBack={() => setStage("complexity")}
              onContinue={() => void handleGenerate()}
              continueLabel={isGenerating ? "Creating…" : "Create scene"}
              busy={isGenerating}
            />
          </motion.section>
        )}
      </AnimatePresence>
    </SessionSetupShell>
  );
}
