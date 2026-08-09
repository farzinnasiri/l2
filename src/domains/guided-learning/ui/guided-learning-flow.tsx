"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BriefcaseBusiness,
  Check,
  CircleDashed,
  ClipboardList,
  HeartHandshake,
  Languages,
  Loader2,
  Shuffle,
  Store,
  Target,
  Type,
  Wand2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Doc, Id } from "../../../../convex/_generated/dataModel";
import { SURFACE_CARD } from "@/constants/ui";
import {
  SESSION_SETUP_STAGE_TRANSITION,
  SESSION_SETUP_STAGE_VARIANTS,
  SessionSetupActions,
  SessionSetupProgress,
  SessionSetupSegmentedControl,
  SessionSetupShell,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";
import { useGuidedLearningSetup } from "@/domains/guided-learning/client/use-guided-learning-setup";
import type { GuidedLearningSetupStage } from "@/domains/guided-learning/client/use-guided-learning-setup";
import { LEARNING_TARGET_CATEGORIES } from "@/domains/guided-learning/learning-target-catalog";
import type { GuidedLearningDifficulty, GuidedLearningPhase, GuidedLearningReview } from "@/domains/guided-learning/model";
import type { LearningTarget } from "@/domains/guided-learning/learning-target";
import { cn } from "@/lib/utils";
import { getReviewScoreBand, normalizeReviewScore, ReviewScoreGauge } from "@/domains/coaching/ui/review-score-gauge";

type GuidedLearningFlowProps = {
  coachSessionId: Id<"coachSessions">;
  onExit: () => void;
  onStarted: (sessionId: Id<"guidedLearningSessions">, coachSessionId: Id<"coachSessions">) => void;
  initialTarget?: LearningTarget;
  learningActivityId?: Id<"masteryMissions">;
};

const difficultyOptions: Array<{ id: GuidedLearningDifficulty; label: string; detail: string }> = [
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

const GUIDED_SETUP_STAGES: readonly GuidedLearningSetupStage[] = ["category", "target", "difficulty", "review", "starting"];
const GUIDED_PROGRESS_STEPS = ["Family", "Skill", "Difficulty", "Review"] as const;

export function GuidedLearningFlow({
  coachSessionId,
  onExit,
  onStarted,
  initialTarget,
  learningActivityId,
}: GuidedLearningFlowProps) {
  const {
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
    start: handleStart,
  } = useGuidedLearningSetup({ coachSessionId, initialTarget, learningActivityId, onStarted });
  const direction = useSessionSetupDirection(stage, GUIDED_SETUP_STAGES);
  const activeProgressStep = Math.min(GUIDED_PROGRESS_STEPS.length - 1, GUIDED_SETUP_STAGES.indexOf(stage));

  const handleBack = () => {
    if (stage === "category") return onExit();
    if (stage === "target") return setStage("category");
    if (stage === "difficulty") return setStage("target");
    if (stage === "review") return setStage("difficulty");
  };

  return (
    <SessionSetupShell onBack={handleBack} backDisabled={stage === "starting"}>
      {stage !== "starting" && <SessionSetupProgress steps={GUIDED_PROGRESS_STEPS} activeStep={activeProgressStep} />}

      <AnimatePresence mode="wait" custom={direction}>
        {stage === "category" && (
          <motion.section
            key="category"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">What kind of skill?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose one family. You’ll pick the exact skill next.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {LEARNING_TARGET_CATEGORIES.map((category) => {
                const Icon = categoryIcons[category.id] ?? Wand2;
                const selected = category.id === categoryId;
                return (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setCategoryId(category.id);
                      setSelectedTarget(category.targets[0] ?? null);
                      setCustomTarget("");
                    }}
                    className={cn(
                      "flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", selected ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground")}>
                      <Icon className="size-4" />
                    </span>
                    <span className="text-sm font-semibold leading-5">{category.label}</span>
                  </button>
                );
              })}
            </div>
            <SessionSetupActions onBack={onExit} onContinue={() => setStage("target")} />
          </motion.section>
        )}

        {stage === "target" && (
          <motion.section
            key="target"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">What do you want to do?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose one useful outcome from {selectedCategory.label.toLowerCase()}.</p>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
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
                      "flex min-h-28 flex-col rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                      selected ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20" : "border-border/60 bg-muted/25 hover:bg-muted/40",
                    )}
                  >
                    <span className="text-sm font-semibold leading-5">{target.label}</span>
                    <span className="mt-1 text-xs leading-5 text-muted-foreground">{target.outcome}</span>
                  </button>
                );
              })}
            </div>

            <label className={cn(
              "mt-4 block rounded-2xl border border-border/60 bg-muted/25 p-3 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15",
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
                placeholder="e.g. explain a medical symptom"
                className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
              />
            </label>
            <SessionSetupActions
              onBack={() => setStage("category")}
              onContinue={() => setStage("difficulty")}
              continueDisabled={!resolvedTarget}
            />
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
            <h2 className="text-xl font-bold tracking-tight">How much support?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">L2 adapts the examples, hints, and amount of independence.</p>
            <div className="mt-6">
              <SessionSetupSegmentedControl
                layoutId="guided-learning-difficulty"
                options={difficultyOptions}
                value={difficulty}
                onChange={setDifficulty}
              />
            </div>
            <SessionSetupActions onBack={() => setStage("target")} onContinue={() => setStage("review")} continueLabel="Review" />
          </motion.section>
        )}

        {stage === "review" && resolvedTarget && (
          <motion.section
            key="review"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
            className={cn(SURFACE_CARD, "overflow-hidden p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">{resolvedTarget.label}</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{resolvedTarget.outcome}</p>
            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <dt className="text-muted-foreground">Skill family</dt>
              <dd className="text-right font-medium">{selectedCategory.label}</dd>
              <dt className="text-muted-foreground">Support</dt>
              <dd className="text-right font-medium capitalize">{difficulty}</dd>
            </dl>
            {error && <p className="mt-5 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
            <SessionSetupActions
              onBack={() => setStage("difficulty")}
              onContinue={() => void handleStart()}
              continueLabel="Start learning"
            />
          </motion.section>
        )}

        {stage === "starting" && resolvedTarget && (
          <motion.section
            key="starting"
            custom={direction}
            variants={SESSION_SETUP_STAGE_VARIANTS}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SESSION_SETUP_STAGE_TRANSITION}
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
    </SessionSetupShell>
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
}: {
  session: Doc<"guidedLearningSessions">;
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
    </div>
  );
}

export function GuidedLearningReviewCard({
  review,
  failed,
  retrying,
  settling,
  onRetry,
  onTranslate,
}: {
  review?: GuidedLearningReview;
  failed: boolean;
  retrying: boolean;
  settling: boolean;
  onRetry: () => void;
  onTranslate: (text: string) => Promise<string>;
}) {
  if (!review) {
    return (
      <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl rounded-[1.5rem] bg-card/85 p-5")}>
        <div className="flex items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            {failed || settling ? <CircleDashed className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold">{failed ? "Your review needs another try" : settling ? "Session complete" : "Building your learning review"}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {failed ? "Your session is safe. Try the review again." : settling ? "Take a moment with that last reply. Your review is on the way." : "Looking at how this learning session went."}
            </p>
          </div>
          {failed && (
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold transition-colors hover:bg-muted disabled:opacity-50"
            >
              {retrying ? "Trying…" : "Try again"}
            </button>
          )}
        </div>
      </div>
    );
  }

  const score = normalizeReviewScore(review.score);
  const scoreBand = getReviewScoreBand(score);
  const scoreLabel = score >= 9 ? "Excellent session" : score >= 7 ? "Strong session" : score >= 5 ? "Useful progress" : "Keep building";

  return (
    <div className={cn(SURFACE_CARD, "mx-auto w-full max-w-2xl overflow-hidden rounded-[1.5rem] bg-card/90 p-5 sm:p-7")}>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
        <ReviewScoreGauge score={score} tone={scoreBand.tone} size="lg" />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Learning review</p>
          <h3 className="mt-1 text-2xl font-black tracking-tight">{scoreLabel}</h3>
          <GuidedLearningReviewText text={review.verdict} onTranslate={onTranslate} />
          <div className="mt-4 rounded-2xl bg-primary-soft/70 px-4 py-3 text-sm leading-relaxed text-primary-soft-foreground">
            <span className="font-bold">Next:</span>{" "}
            <GuidedLearningReviewText text={review.nextStep} onTranslate={onTranslate} compact />
          </div>
        </div>
      </div>
    </div>
  );
}

function GuidedLearningReviewText({
  text,
  onTranslate,
  compact = false,
}: {
  text: string;
  onTranslate: (text: string) => Promise<string>;
  compact?: boolean;
}) {
  const [translation, setTranslation] = useState<string | null>(null);
  const [translationOpen, setTranslationOpen] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const toggleTranslation = async () => {
    if (translationOpen) {
      setTranslationOpen(false);
      return;
    }
    setTranslationOpen(true);
    if (translation) return;
    setIsTranslating(true);
    try {
      setTranslation(await onTranslate(text));
    } catch {
      setTranslation("Translation is unavailable right now.");
    } finally {
      setIsTranslating(false);
    }
  };

  return (
    <div className={compact ? "inline" : "mt-2"}>
      <span className={compact ? undefined : "text-sm leading-relaxed text-muted-foreground"}>{text}</span>
      <button
        type="button"
        onClick={() => void toggleTranslation()}
        aria-label={translationOpen ? "Hide translation" : "Translate"}
        className={cn(
          "ml-1 inline-grid size-8 translate-y-1 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          translationOpen && "text-primary",
        )}
      >
        {isTranslating ? <Loader2 className="size-3.5 animate-spin" /> : <Languages className="size-3.5" />}
      </button>
      <AnimatePresence initial={false}>
        {translationOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="mt-2 rounded-xl bg-muted/80 px-3 py-2 text-sm leading-relaxed text-foreground">
              {translation ?? "Translating…"}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
