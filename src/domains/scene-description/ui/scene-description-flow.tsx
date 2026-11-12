"use client";

import { useMemo, useState } from "react";
import { useAction } from "convex/react";
import { AnimatePresence } from "framer-motion";
import { Image as ImageIcon, Loader2, SlidersHorizontal, Sparkles } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Doc, Id } from "../../../../convex/_generated/dataModel";
import { cn } from "@/lib/utils";
import type {
  SceneDescriptionComplexity,
  SceneDescriptionDifficulty,
} from "@/domains/scene-description/model";
import type { SceneDescriptionActivityLaunch } from "@/domains/learning-plan/model";
import { sceneSubjectsForLearner } from "@/domains/scene-description/subjects";
import {
  SessionSetupActions,
  SessionSetupChoice,
  SessionSetupHeading,
  SessionSetupSegmentedControl,
  SessionSetupShell,
  SessionSetupStage,
  SessionSetupStatus,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";
import { SCENE_DESCRIPTION_MAXIMUM_TURNS, SCENE_DESCRIPTION_MINIMUM_TURNS } from "@/domains/scene-description/policy";

type SceneSetupStage = "choice" | "topic" | "difficulty" | "complexity" | "review";

const SCENE_SETUP_STAGES: readonly SceneSetupStage[] = ["choice", "topic", "difficulty", "complexity", "review"];
const SCENE_PROGRESS_STEPS = ["Subject", "Support", "Detail", "Review"] as const;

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
  interestAreas,
  interests,
  generationSession,
  onExit,
  onStarted,
  onRetryGeneration,
}: {
  coachSessionId: Id<"coachSessions">;
  preset?: SceneDescriptionActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
  interestAreas?: readonly string[];
  interests?: readonly string[];
  generationSession?: Doc<"sceneDescriptionSessions"> | null;
  onExit: () => void;
  onStarted: (sessionId: Id<"sceneDescriptionSessions">) => void;
  onRetryGeneration?: () => void;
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
  const subjects = useMemo(
    () => sceneSubjectsForLearner({ interestAreas, interests }),
    [interestAreas, interests],
  );
  const generationFailed = generationSession?.status === "failed";
  const waitingForGeneratedScene = isGenerating
    || (generationSession != null && generationSession.status !== "ready" && generationSession.status !== "completed" && !generationFailed);
  const showProgress = stage !== "choice" && !waitingForGeneratedScene && !generationFailed;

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
      setIsGenerating(false);
    }
  };

  return (
    <SessionSetupShell
      onExit={onExit}
      exitDisabled={waitingForGeneratedScene}
      progress={showProgress ? { steps: SCENE_PROGRESS_STEPS, activeStep: SCENE_SETUP_STAGES.indexOf(stage) - 1 } : null}
    >
      {generationFailed ? (
        <SessionSetupStatus
          title="The scene could not be created"
          detail="Your choices are still here. You won’t be charged for this failed attempt."
          error={generationSession.error ?? "Try a new scene setup."}
          onRetry={() => {
            setError(null);
            onRetryGeneration?.();
          }}
        />
      ) : waitingForGeneratedScene ? (
        <SessionSetupStatus
          title="Creating your scene"
          detail="L2 is composing one useful moment to explore."
        />
      ) : (
        <AnimatePresence mode="wait" custom={direction}>
          {stage === "choice" && (
            <SessionSetupStage key="choice" direction={direction}>
              <SessionSetupHeading>New scene</SessionSetupHeading>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                L2 will make an image, then help you describe what you notice.
              </p>
              <div className="mt-5 space-y-2">
                <SessionSetupChoice
                  onClick={() => void handleGenerate()}
                  disabled={isGenerating}
                  emphasis="primary"
                  icon={isGenerating ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                  title="Surprise me"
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
            </SessionSetupStage>
          )}

          {stage === "topic" && (
            <SessionSetupStage key="topic" direction={direction}>
              <div className="flex items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <ImageIcon className="size-5" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <SessionSetupHeading>What should we look at?</SessionSetupHeading>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Pick a subject, write your own, or leave it open.</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {subjects.map((subject) => {
                  const selected = topic.trim() === subject.topic;
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => setTopic(selected ? "" : subject.topic)}
                      className={cn(
                        "rounded-full px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted/60 text-foreground hover:bg-muted",
                      )}
                    >
                      {subject.label}
                    </button>
                  );
                })}
              </div>

              <label className="mt-5 block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15">
                <span className="text-sm font-semibold">Your idea</span>
                <span className="ml-2 text-xs text-muted-foreground">Optional</span>
                <textarea
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="A train station, a family cooking, or leave this open…"
                  className="mt-1 block min-h-16 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
                />
              </label>

              <SessionSetupActions onBack={() => setStage("choice")} onContinue={() => setStage("difficulty")} />
            </SessionSetupStage>
          )}

          {stage === "difficulty" && (
            <SessionSetupStage key="difficulty" direction={direction}>
              <SessionSetupHeading>How much language support?</SessionSetupHeading>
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
            </SessionSetupStage>
          )}

          {stage === "complexity" && (
            <SessionSetupStage key="complexity" direction={direction}>
              <SessionSetupHeading>How much should be happening?</SessionSetupHeading>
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
            </SessionSetupStage>
          )}

          {stage === "review" && (
            <SessionSetupStage key="review" direction={direction}>
              <SessionSetupHeading>Your scene</SessionSetupHeading>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
                <dt className="text-muted-foreground">Subject</dt>
                <dd className="truncate text-right font-medium">{topic.trim() || "L2 chooses"}</dd>
                <dt className="text-muted-foreground">Support</dt>
                <dd className="text-right font-medium">{selectedDifficulty.label}</dd>
                <dt className="text-muted-foreground">Detail</dt>
                <dd className="text-right font-medium">{selectedComplexity.label}</dd>
                <dt className="text-muted-foreground">Length</dt>
                <dd className="text-right font-medium">{SCENE_DESCRIPTION_MINIMUM_TURNS}–{SCENE_DESCRIPTION_MAXIMUM_TURNS} replies</dd>
              </dl>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                Your review unlocks after {SCENE_DESCRIPTION_MINIMUM_TURNS} replies from L2, so it has enough of your language to be useful.
              </p>
              {error && <p role="alert" className="mt-4 text-sm font-medium text-destructive">{error}</p>}
              <SessionSetupActions
                onBack={() => setStage(preset ? "choice" : "complexity")}
                showBack={!preset}
                onContinue={() => void handleGenerate()}
                continueLabel={isGenerating ? "Creating…" : "Create scene"}
                busy={isGenerating}
              />
            </SessionSetupStage>
          )}
        </AnimatePresence>
      )}
    </SessionSetupShell>
  );
}
