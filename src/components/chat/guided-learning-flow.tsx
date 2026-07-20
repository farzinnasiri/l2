"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  ClipboardList,
  Gauge,
  HeartHandshake,
  Loader2,
  Shuffle,
  Store,
  Target,
  Type,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Doc, Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { CONTROL_PILL, SURFACE_CARD } from "@/constants/ui";
import { DEFAULT_LEARNING_TARGET, LEARNING_TARGET_CATEGORIES, customLearningTarget } from "@/lib/learning-targets/catalog";
import type {
  GuidedLearningDifficulty,
  GuidedLearningPhase,
} from "@/lib/guided-learning/types";
import type { LearningTarget } from "@/lib/learning-targets/types";
import { cn } from "@/lib/utils";

type WizardStage = "choose" | "review" | "starting";

type GuidedLearningFlowProps = {
  chatSessionId: Id<"chatSessions">;
  onExit: () => void;
  onStarted: (sessionId: Id<"guidedLearningSessions">) => void;
  initialTarget?: LearningTarget;
  learningActivityId?: Id<"masteryMissions">;
};

const difficultyOptions: Array<{
  id: GuidedLearningDifficulty;
  label: string;
  detail: string;
}> = [
  { id: "simple", label: "Simple", detail: "smaller steps" },
  { id: "adaptive", label: "Adaptive", detail: "adjusts with you" },
  { id: "challenge", label: "Challenge", detail: "less support" },
];

const categoryIcons: Record<string, LucideIcon> = {
  numbers: Type,
  money: Store,
  time: ClipboardList,
  timeframes: Shuffle,
  description: Wand2,
  interaction: HeartHandshake,
  extended: BriefcaseBusiness,
};

export function GuidedLearningFlow({
  chatSessionId,
  onExit,
  onStarted,
  initialTarget,
  learningActivityId,
}: GuidedLearningFlowProps) {
  const startSession = useAction(api.guidedLearningActions.start);
  const [stage, setStage] = useState<WizardStage>(initialTarget ? "review" : "choose");
  const [categoryId, setCategoryId] = useState(initialTarget?.categoryId ?? LEARNING_TARGET_CATEGORIES[0].id);
  const [selectedTarget, setSelectedTarget] = useState<LearningTarget | null>(initialTarget?.id === "custom" ? null : initialTarget ?? DEFAULT_LEARNING_TARGET);
  const [customTarget, setCustomTarget] = useState(initialTarget?.id === "custom" ? initialTarget.label : "");
  const [difficulty, setDifficulty] = useState<GuidedLearningDifficulty>("adaptive");
  const [error, setError] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => LEARNING_TARGET_CATEGORIES.find((category) => category.id === categoryId) ?? LEARNING_TARGET_CATEGORIES[0],
    [categoryId],
  );
  const resolvedTarget = customTarget.trim() ? customLearningTarget(customTarget) : selectedTarget;

  const handleStart = async () => {
    if (!resolvedTarget) return;
    setStage("starting");
    setError(null);
    try {
      const session = await startSession({
        chatSessionId,
        target: resolvedTarget,
        difficulty,
        masteryMissionId: learningActivityId,
        clientRequestId: crypto.randomUUID(),
      }) as Doc<"guidedLearningSessions"> | null;
      if (!session) throw new Error("L2 could not start this session.");
      onStarted(session._id);
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "";
      setError(message.includes("OPENAI_API_KEY")
        ? "Learn with L2 needs the OpenAI API key in the active Convex environment."
        : "L2 could not start this session. Please try again.");
      setStage("review");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <div className="flex items-center px-1">
        <button
          type="button"
          onClick={stage === "review" ? () => setStage("choose") : onExit}
          disabled={stage === "starting"}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {stage === "choose" && (
          <motion.section
            key="choose"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">Choose a skill</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Pick what you want L2 to teach you.</p>

            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Skill family</p>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Learning categories">
                {LEARNING_TARGET_CATEGORIES.map((category) => {
                  const Icon = categoryIcons[category.id] ?? Wand2;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      role="tab"
                      aria-selected={category.id === categoryId && !customTarget.trim()}
                      onClick={() => {
                        setCategoryId(category.id);
                        setSelectedTarget(category.targets[0] ?? null);
                        setCustomTarget("");
                      }}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        category.id === categoryId && !customTarget.trim()
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-muted/60 text-foreground hover:bg-muted",
                      )}
                    >
                      <Icon className="size-3.5" />
                      {category.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2 text-xs font-medium text-muted-foreground">What do you want to learn?</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {selectedCategory.targets.map((target) => {
                  const selected = selectedTarget?.id === target.id && !customTarget.trim();
                  return (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => {
                        setSelectedTarget(target);
                        setCustomTarget("");
                      }}
                      className={cn(
                        "flex min-h-32 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                        selected
                          ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20"
                          : "border-border/60 bg-muted/25 hover:border-border hover:bg-muted/40",
                      )}
                    >
                      <span className="text-sm font-semibold leading-5">{target.label}</span>
                      <span className="mt-1 text-xs leading-5 text-muted-foreground">{target.outcome}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className={cn(
              "mt-5 block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15",
              customTarget.trim() && "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20",
            )}>
                <span className="text-sm font-semibold">Something specific</span>
                <textarea
                  value={customTarget}
                  onChange={(event) => {
                    setCustomTarget(event.target.value);
                    if (event.target.value) setSelectedTarget(null);
                  }}
                  maxLength={120}
                  rows={2}
                  placeholder="e.g. understand football scores or explain a medical symptom"
                  className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
                />
            </label>

            <div className="mt-6 flex border-t border-border/60 pt-4">
              <Button
                type="button"
                className="h-11 flex-1 rounded-full"
                disabled={!resolvedTarget}
                onClick={() => setStage("review")}
              >
                Continue
              </Button>
            </div>
          </motion.section>
        )}

        {stage === "review" && resolvedTarget && (
          <motion.section
            key="review"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <div className="min-w-0">
              <h2 className="text-xl font-bold tracking-tight">{resolvedTarget.label}</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{resolvedTarget.outcome}</p>
            </div>

            <fieldset className="mt-6 border-t border-border/60 pt-5">
              <legend className="flex items-center gap-2 pr-2 text-sm font-semibold">
                <Gauge className="size-4" /> Difficulty
              </legend>
              <div className={cn(CONTROL_PILL, "mt-3 grid w-full grid-cols-3")}>
                {difficultyOptions.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setDifficulty(option.id)}
                    className={cn(
                      "relative rounded-full px-2 py-2 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                    )}
                  >
                    {difficulty === option.id && (
                      <motion.div
                        layoutId="guided-learning-difficulty"
                        className="absolute inset-0 rounded-full bg-primary shadow-sm"
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className={cn("relative z-10 block text-sm font-medium", difficulty === option.id ? "text-primary-foreground" : "text-muted-foreground")}>
                      {option.label}
                    </span>
                    <span className={cn("relative z-10 mt-0.5 block text-[10px] font-medium uppercase tracking-wide", difficulty === option.id ? "text-primary-foreground/70" : "text-muted-foreground/70")}>
                      {option.detail}
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            {error && (
              <p className="mt-5 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="mt-7 flex gap-2">
              <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={() => setStage("choose")}>
                Change focus
              </Button>
              <Button type="button" className="h-11 flex-1 rounded-full" onClick={() => void handleStart()}>
                Start
                <ChevronRight className="ml-1.5 size-4" />
              </Button>
            </div>
          </motion.section>
        )}

        {stage === "starting" && resolvedTarget && (
          <motion.section
            key="starting"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-center gap-3">
              <Loader2 className="size-4 animate-spin" />
              <div className="min-w-0">
                <p className="font-medium">Starting {resolvedTarget.label.toLowerCase()}</p>
                <p className="mt-0.5 text-sm capitalize text-muted-foreground">{difficulty}</p>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

const phaseLabels: Record<GuidedLearningPhase, string> = {
  check: "Finding your starting point",
  show: "Making the pattern clear",
  try: "Practicing with support",
  use: "Using it in fresh situations",
  takeaway: "Session complete",
};

export function GuidedLearningSessionBanner({
  session,
  onExit,
  onStartRoleplay,
}: {
  session: Doc<"guidedLearningSessions">;
  onExit: () => void;
  onStartRoleplay?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/55 bg-card/80 px-4 py-3 shadow-sm">
      <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
        {session.status === "completed" ? <Check className="size-4" /> : <Target className="size-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{session.request.target.label}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{phaseLabels[session.phase]}</p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {session.status === "completed" && onStartRoleplay && (
          <button
            type="button"
            onClick={onStartRoleplay}
            className="min-h-10 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            Use in roleplay
          </button>
        )}
        <button
          type="button"
          onClick={onExit}
          className="min-h-10 rounded-full px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          Leave
        </button>
      </div>
    </div>
  );
}
