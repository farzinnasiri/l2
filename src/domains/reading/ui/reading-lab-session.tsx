"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  BrainCircuit,
  BookOpen,
  Check,
  ChevronRight,
  FileText,
  Loader2,
  MessageSquareText,
  Newspaper,
  PenLine,
  Sparkles,
  Type,
  TriangleAlert,
} from "lucide-react";
import { INTEREST_AREA_LABELS, PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { CONTROL_PILL, SURFACE_CARD } from "@/constants/ui";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import type { L2Expression } from "@/platform/sensory/model";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import { ReadingLabReader } from "@/domains/reading/ui/reading-lab-reader";
import { Button } from "@/components/ui/button";
import { ADJACENT_TOPICS } from "@/domains/reading/lab/topics";
import { cn } from "@/lib/utils";
import { extractSentenceSelectionContext } from "@/domains/reading/selection";
import type { LearningProfile } from "@/domains/learning-profile/model";
import type { ReadingLabSession, ReadingSelection } from "@/domains/reading/model";
import type { ReadingActivityLaunch } from "@/domains/learning-plan/model";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { useRouter } from "next/navigation";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";

type ReadingFormat = "essay" | "article" | "dialogue" | "letter";
type ReadingLength = "short" | "medium" | "long";
type DifficultyMode = "simple" | "adaptive" | "challenge";
type WizardStage = "choice" | "customize" | "review" | "generating" | "ready";
type CustomizeStep = "format" | "topic" | "length" | "difficulty";

type TopicOption = {
  id: string;
  label: string;
  source: "interest" | "adjacent";
  interestAreaId: string;
};

type ReadingLabSessionFlowProps = {
  generalConversationId: Id<"chatSessions">;
  profile: LearningProfile | null;
  onExit: () => void;
  onAskAI?: (selection: { text: string; context: string }) => void;
  initialSession?: ReadingLabSession | null;
  preset?: ReadingActivityLaunch;
  learningActivityId?: Id<"masteryMissions">;
};

const formatOptions: Array<{ id: ReadingFormat; label: string; icon: typeof FileText; description: string }> = [
  { id: "essay", label: "Essay", icon: PenLine, description: "Reflective argument" },
  { id: "article", label: "Article", icon: Newspaper, description: "Explainer" },
  { id: "dialogue", label: "Dialogue", icon: MessageSquareText, description: "Conversation" },
  { id: "letter", label: "Letter", icon: FileText, description: "Personal note" },
];

const lengthOptions: Array<{ id: ReadingLength; label: string; detail: string }> = [
  { id: "short", label: "Short", detail: "2 min read" },
  { id: "medium", label: "Medium", detail: "4 min read" },
  { id: "long", label: "Long", detail: "7 min read" },
];

const difficultyOptions: Array<{
  id: DifficultyMode;
  label: string;
  description: string;
  adjustment: string;
}> = [
  {
    id: "simple",
    label: "Simple",
    description: "Stays at your level.",
    adjustment: "lighter",
  },
  {
    id: "adaptive",
    label: "Adaptive",
    description: "A small stretch.",
    adjustment: "default",
  },
  {
    id: "challenge",
    label: "Challenge",
    description: "Pushes further.",
    adjustment: "more challenging",
  },
];

const generationSteps: Array<{ status: NonNullable<ReadingLabSession["status"]>; label: string }> = [
  { status: "queued", label: "Checking profile" },
  { status: "planning", label: "Shaping idea" },
  { status: "drafting", label: "Writing draft" },
  { status: "reviewing", label: "Reviewing" },
  { status: "structuring", label: "Preparing reader" },
];

const MAX_SELECTION_WORDS = 8;
const CUSTOM_TOPIC_ID = "custom-topic";
const WIZARD_STEPS: WizardStage[] = ["choice", "customize", "review", "generating", "ready"];
const CUSTOMIZE_STEPS: CustomizeStep[] = ["format", "topic", "length", "difficulty"];
const FLOW_STEPS: Array<{ id: CustomizeStep | "review" | "create"; label: string }> = [
  { id: "format", label: "Format" },
  { id: "topic", label: "Topic" },
  { id: "length", label: "Length" },
  { id: "difficulty", label: "Difficulty" },
  { id: "review", label: "Review" },
  { id: "create", label: "Create" },
];

function articleFor(word: string) {
  return /^[aeiou]/i.test(word) ? "An" : "A";
}

function makeTopicOptions(profile: LearningProfile | null, relatedSeed: number): TopicOption[] {
  const interestAreas = profile?.interestAreas?.length ? profile.interestAreas : ["philosophy", "news_events", "work_office"];
  const interestOptions = interestAreas.slice(0, 4).map((interestAreaId) => ({
    id: `interest-${interestAreaId}`,
    label: INTEREST_AREA_LABELS[interestAreaId]?.label ?? interestAreaId.replaceAll("_", " "),
    source: "interest" as const,
    interestAreaId,
  }));

  const adjacentPool = interestAreas
    .flatMap((interestAreaId) =>
      (ADJACENT_TOPICS[interestAreaId] ?? []).map((topic) => ({
        id: `adjacent-${interestAreaId}-${topic}`,
        label: topic,
        source: "adjacent" as const,
        interestAreaId,
      })),
    );
  const adjacentOptions = seededShuffle(adjacentPool, relatedSeed).slice(0, 6);

  return [...interestOptions, ...adjacentOptions];
}

function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const shuffled = [...items];
  let state = seed || 1;
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    const swapIndex = state % (index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function ReadingLabEmptyEntry({
  isLeaving = false,
  onStart,
  onStartRoleplay,
  onStartGuidedLearning,
}: {
  isLeaving?: boolean;
  onStart: () => void;
  onStartRoleplay?: () => void;
  onStartGuidedLearning?: () => void;
}) {
  const [coachExpression, setCoachExpression] = useState<L2Expression>("happy");
  const flows = [
    { label: "Reading Lab", descriptionId: "practice.writeReading" as const, icon: BookOpen, active: true, onClick: onStart },
    { label: "Roleplay", descriptionId: "practice.actOutScene" as const, icon: MessageSquareText, active: Boolean(onStartRoleplay), onClick: onStartRoleplay },
    { label: "Learn with L2", descriptionId: "practice.buildSkill" as const, icon: BrainCircuit, active: Boolean(onStartGuidedLearning), onClick: onStartGuidedLearning },
    { label: "Practice Terms", descriptionId: "practice.useWords" as const, icon: Check },
  ];

  return (
    <div className={cn("mx-auto flex w-full max-w-xl flex-col items-center px-1 py-2", isLeaving && "pointer-events-none")}>
      <div
        className={cn(
          "flex flex-col items-center text-center motion-reduce:animate-none",
          isLeaving
            ? "animate-out fade-out-0 slide-out-to-top-2 duration-150 [animation-fill-mode:forwards]"
            : "animate-in fade-in-0 slide-in-from-bottom-2 duration-[220ms] ease-[var(--ease-out-quint)]",
        )}
      >
        <div className="mb-3 grid min-h-28 place-items-center">
          <L2Face expression={coachExpression} size="companion" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Practice</h2>
      </div>

      <div className="mt-5 grid w-full grid-cols-2 gap-3">
        {flows.map((flow, index) => {
          const Icon = flow.icon;
          const transitionClass = isLeaving
            ? "animate-out fade-out-0 slide-out-to-top-3 duration-150 [animation-fill-mode:forwards] motion-reduce:animate-none"
            : "animate-in fade-in-0 slide-in-from-bottom-2 duration-[220ms] ease-[var(--ease-out-quint)] motion-reduce:animate-none";
          const transitionStyle = { animationDelay: `${isLeaving ? (flows.length - index - 1) * 25 : index * 35}ms` };
          if (flow.active) {
            return (
              <button
                key={flow.label}
                type="button"
                style={transitionStyle}
                onPointerEnter={() => setCoachExpression("excited")}
                onPointerLeave={() => setCoachExpression("happy")}
                onPointerDown={() => setCoachExpression("excited")}
                onFocus={() => setCoachExpression("excited")}
                onBlur={() => setCoachExpression("happy")}
                onClick={() => {
                  setCoachExpression("excited");
                  flow.onClick?.();
                }}
                className={cn(
                  SURFACE_CARD,
                  transitionClass,
                  "group flex min-h-36 flex-col rounded-[2rem] p-4 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]",
                )}
              >
                <div className="flex items-start justify-between">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                    <Icon className="size-6" strokeWidth={1.9} />
                  </div>
                  <ChevronRight className="mt-1 size-5 text-muted-foreground transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
                <div className="mt-auto pt-3">
                  <span className="block text-lg font-bold tracking-tight">{flow.label}</span>
                  <p className="mt-1 text-sm font-medium leading-5 text-muted-foreground">
                    <AdaptiveText id={flow.descriptionId} />
                  </p>
                </div>
              </button>
            );
          }

          return (
            <div
              key={flow.label}
              style={transitionStyle}
              className={cn("flex min-h-36 flex-col rounded-[2rem] border border-dashed border-border/60 bg-background/45 p-4 opacity-45", transitionClass)}
            >
              <div className="flex items-start justify-between">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <Icon className="size-6" strokeWidth={1.75} />
                </div>
                <span className="pt-1 text-[0.6875rem] font-bold uppercase text-muted-foreground">Soon</span>
              </div>
              <div className="mt-auto pt-3">
                <span className="block text-lg font-bold tracking-tight text-muted-foreground">{flow.label}</span>
                <p className="mt-1 text-sm font-medium leading-5 text-muted-foreground/80">
                  <AdaptiveText id={flow.descriptionId} />
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ReadingLabSessionFlow({
  generalConversationId,
  profile,
  onExit,
  onAskAI,
  initialSession = null,
  preset,
  learningActivityId,
}: ReadingLabSessionFlowProps) {
  const router = useRouter();
  const generateReading = useAction(api.domains.reading.lab_actions_interface.generate);
  const markRead = useMutation(api.domains.reading.lab_interface.markRead);
  const [relatedSeed, setRelatedSeed] = useState(1);
  const topicOptions = useMemo(() => makeTopicOptions(profile, relatedSeed), [profile, relatedSeed]);
  const [stage, setStage] = useState<WizardStage>(initialSession ? "ready" : preset ? "review" : "choice");
  const [format, setFormat] = useState<ReadingFormat>(preset?.format ?? "essay");
  const [topicId, setTopicId] = useState(preset ? CUSTOM_TOPIC_ID : topicOptions[0]?.id ?? "interest-philosophy");
  const [customTopic, setCustomTopic] = useState(preset?.topic ?? "");
  const [length, setLength] = useState<ReadingLength>(preset?.length ?? "medium");
  const [difficulty, setDifficulty] = useState<DifficultyMode>(preset?.difficulty ?? "adaptive");
  const [customizeStep, setCustomizeStep] = useState<CustomizeStep>("format");
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [completedSession, setCompletedPiece] = useState<ReadingLabSession | null>(initialSession);
  const [selection, setSelection] = useState<ReadingSelection | null>(null);
  const readerContentRef = useRef<HTMLDivElement>(null);
  const [markingRead, setMarkingRead] = useState(false);
  const [markedReadSessionId, setMarkedReadSessionId] = useState<Id<"readingLabPieces"> | null>(null);
  const [markReadError, setMarkReadError] = useState<string | null>(null);
  const generatedSession = useQuery(api.domains.reading.lab_interface.getForConversation, generationStartedAt ? { generalConversationId } : "skip");
  const persistedSession = useQuery(
    api.domains.reading.lab_interface.getSession,
    completedSession ? { id: completedSession._id } : "skip",
  );
  const readingLabSession = persistedSession ?? completedSession ?? generatedSession ?? initialSession;
  const savedTermIds = useQuery(
    api.domains.reading.gloss_interface.listSavedTermIds,
    readingLabSession?.status === "ready" ? { readingLabSessionId: readingLabSession._id } : "skip",
  ) ?? [];

  const selectedTopic = topicOptions.find((topic) => topic.id === topicId) ?? topicOptions[0];
  const trimmedCustomTopic = customTopic.trim();
  const isCustomTopicSelected = topicId === CUSTOM_TOPIC_ID && trimmedCustomTopic.length > 0;
  const selectedTopicLabel = isCustomTopicSelected ? trimmedCustomTopic : selectedTopic?.label ?? "philosophy";
  const selectedTopicSource = isCustomTopicSelected ? "Custom" : selectedTopic?.source === "adjacent" ? "Related" : null;
  const selectedFormat = formatOptions.find((option) => option.id === format) ?? formatOptions[0];
  const selectedLength = lengthOptions.find((option) => option.id === length) ?? lengthOptions[1];
  const selectedDifficulty = difficultyOptions.find((option) => option.id === difficulty) ?? difficultyOptions[1];
  const proficiency = PROFICIENCY_LEVELS.find((level) => level.id === profile?.proficiencyLevel);
  const currentGenerationStatus = stage === "generating" ? readingLabSession?.status ?? "queued" : "queued";
  const currentGenerationStep = Math.max(
    0,
    generationSteps.findIndex((step) => step.status === currentGenerationStatus),
  );

  const interestTopics = topicOptions.filter((topic) => topic.source === "interest");
  const adjacentTopics = topicOptions.filter((topic) => topic.source === "adjacent");
  const wizardIndex = WIZARD_STEPS.indexOf(stage);
  const customizeIndex = CUSTOMIZE_STEPS.indexOf(customizeStep);
  const activeFlowStep =
    stage === "customize"
      ? customizeStep
      : stage === "review"
        ? "review"
        : stage === "generating" || stage === "ready"
          ? "create"
          : "format";
  const activeFlowStepIndex = FLOW_STEPS.findIndex((step) => step.id === activeFlowStep);

  useEffect(() => {
    if (topicId === CUSTOM_TOPIC_ID && trimmedCustomTopic.length > 0) return;
    if (topicOptions.length > 0 && !topicOptions.some((topic) => topic.id === topicId)) {
      setTopicId(topicOptions[0].id);
    }
  }, [topicId, topicOptions, trimmedCustomTopic.length]);

  useEffect(() => {
    if (!generatedSession || !generationStartedAt) return;
    const belongsToCurrentGeneration = generatedSession.createdAt >= generationStartedAt;
    if (!belongsToCurrentGeneration) return;
    if (generatedSession.status === "ready") {
      setGenerationError(null);
      setCompletedPiece(generatedSession);
      setStage("ready");
    } else if (generatedSession.status === "failed") {
      setGenerationError(generatedSession.error ?? "Reading generation failed.");
      setStage("generating");
    } else if (generatedSession.status !== "queued" || generationStartedAt) {
      setStage("generating");
    }
  }, [generationStartedAt, generatedSession]);

  useEffect(() => {
    setStage(initialSession ? "ready" : "choice");
    setCompletedPiece(initialSession);
    setGenerationStartedAt(null);
    setGenerationError(null);
    setSelection(null);
  }, [initialSession, generalConversationId]);

  useEffect(() => {
    if (stage !== "ready") return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const handleSelectionChange = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const browserSelection = window.getSelection();
        if (!browserSelection || browserSelection.isCollapsed) {
          setSelection(null);
          return;
        }
        if (!readerContentRef.current) {
          setSelection(null);
          return;
        }
        const selectedText = browserSelection.toString().trim().replace(/\s+/g, " ");
        if (!selectedText) {
          setSelection(null);
          return;
        }

        const wordCount = selectedText.split(/\s+/).filter(Boolean).length;
        if (wordCount > MAX_SELECTION_WORDS) {
          setSelection(null);
          return;
        }

        const range = browserSelection.getRangeAt(0);
        if (!readerContentRef.current.contains(range.commonAncestorContainer)) {
          setSelection(null);
          return;
        }

        const elementForNode = (node: Node) => node.nodeType === Node.ELEMENT_NODE
          ? node as Element
          : node.parentElement;
        const sourceStart = elementForNode(range.startContainer)?.closest("[data-reading-source]");
        const sourceEnd = elementForNode(range.endContainer)?.closest("[data-reading-source]");
        if (!sourceStart || sourceStart !== sourceEnd) {
          setSelection(null);
          return;
        }

        const rect = range.getBoundingClientRect();
        const fullText = sourceStart.textContent ?? "";
        const prefixRange = range.cloneRange();
        prefixRange.selectNodeContents(sourceStart);
        prefixRange.setEnd(range.startContainer, range.startOffset);
        const selectionStart = prefixRange.toString().length;
        setSelection({
          text: selectedText,
          context: extractSentenceSelectionContext(fullText, selectionStart, range.toString().length),
          position: {
            x: rect.left + rect.width / 2,
            top: rect.top,
            bottom: rect.bottom,
          },
        });
      }, 250);
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-text-selection-popover]")) return;
      if (readerContentRef.current?.contains(target)) return;
      setSelection(null);
      window.getSelection()?.removeAllRanges();
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [stage]);

  const clearSelection = () => {
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  };

  const handleMarkRead = async () => {
    if (!readingLabSession || markingRead) return false;
    if (readingLabSession.consumedAt || markedReadSessionId === readingLabSession._id) return true;
    setMarkingRead(true);
    setMarkReadError(null);
    try {
      await markRead({ id: readingLabSession._id });
      setMarkedReadSessionId(readingLabSession._id);
      return true;
    } catch (error) {
      setMarkReadError(error instanceof Error ? error.message : "Could not mark this reading as read.");
      return false;
    } finally {
      setMarkingRead(false);
    }
  };

  const startSurprise = () => {
    const adjacentTopics = topicOptions.filter((topic) => topic.source === "adjacent");
    const selectedSurpriseTopic = pickRandom(adjacentTopics.length > 0 ? adjacentTopics : topicOptions);
    const selectedSurpriseFormat = pickRandom(formatOptions)?.id ?? "essay";
    const selectedSurpriseLength = pickRandom(lengthOptions)?.id ?? "medium";
    setFormat(selectedSurpriseFormat);
    setTopicId(selectedSurpriseTopic?.id ?? topicOptions[0]?.id ?? topicId);
    setCustomTopic("");
    setLength(selectedSurpriseLength);
    setDifficulty("adaptive");
    setStage("review");
  };

  const startGeneration = async () => {
    if (!profile) {
      setGenerationError("Complete onboarding first.");
      setStage("generating");
      return;
    }

    const startedAt = Date.now();
    const topicSource: "custom" | "interest" | "adjacent" = isCustomTopicSelected ? "custom" : selectedTopic?.source ?? "interest";
    setGenerationStartedAt(startedAt);
    setGenerationError(null);
    setCompletedPiece(null);
    setStage("generating");

    try {
      const generationInput = {
        generalConversationId,
        format,
        topic: selectedTopicLabel,
        topicSource,
        length,
        difficulty,
        learningActivityId: learningActivityId,
        clientRequestId: crypto.randomUUID(),
      };
      const result = await generateReading(
        isCustomTopicSelected || !selectedTopic?.interestAreaId
          ? generationInput
          : { ...generationInput, interestAreaId: selectedTopic.interestAreaId },
      );
      if (result?.status === "ready") {
        setCompletedPiece(result);
        setStage("ready");
      }
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Reading generation failed.");
    }
  };

  return (
    <div className={cn(
      "mx-auto flex w-full flex-col gap-5",
      stage === "ready" ? "max-w-3xl" : "max-w-2xl",
    )}>
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
      </div>

      {wizardIndex >= 1 && wizardIndex <= 3 && (
        <div className="flex items-center justify-center gap-1.5 overflow-x-auto px-1 pb-1">
          {FLOW_STEPS.map((step, index) => {
            const isActive = activeFlowStepIndex === index;
            const isComplete = activeFlowStepIndex > index;
            return (
              <div key={step.id} className="flex shrink-0 items-center gap-1.5">
                {index > 0 && <span className="h-px w-6 bg-border" />}
                <span
                  className={cn(
                    "text-xs font-medium transition-colors",
                    isActive ? "text-foreground" : isComplete ? "text-primary" : "text-muted-foreground/50",
                  )}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence mode="wait">
        {stage === "choice" && (
          <motion.section
            key="choice"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <h2 className="text-xl font-bold tracking-tight">New reading</h2>

            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={startSurprise}
                className="group flex w-full items-center gap-4 rounded-xl border border-primary/20 bg-primary-soft/50 p-4 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:border-primary/30 hover:bg-primary-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Sparkles className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">Surprise me</span>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setRelatedSeed(Math.floor(Math.random() * 4294967296));
                  setCustomizeStep("format");
                  setStage("customize");
                }}
                className="group flex w-full items-center gap-4 rounded-xl border border-border/70 bg-background p-4 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:border-border hover:bg-muted/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.99]"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card text-foreground">
                  <PenLine className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">I&apos;ll choose</span>
                  <p className="mt-0.5 text-sm text-muted-foreground">You pick everything</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </motion.section>
        )}

        {stage === "customize" && (
          <motion.section
            key="customize"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            <section className={cn(SURFACE_CARD, "overflow-hidden p-5")}>
              <h2 className="mb-5 text-xl font-bold tracking-tight capitalize">{customizeStep}</h2>

              <div className="mb-5 grid grid-cols-4 gap-1.5">
                {CUSTOMIZE_STEPS.map((step, index) => (
                  <div
                    key={step}
                    className={cn(
                      "h-1.5 rounded-full transition-colors",
                      index <= customizeIndex ? "bg-primary" : "bg-muted",
                    )}
                  />
                ))}
              </div>

              <AnimatePresence mode="wait">
                {customizeStep === "format" && (
                  <motion.div
                    key="format"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      {formatOptions.map((option) => {
                        const Icon = option.icon;
                        const selected = format === option.id;
                        return (
                          <ChoiceButton key={option.id} selected={selected} onClick={() => setFormat(option.id)}>
                            <Icon className={cn("size-4 shrink-0", selected ? "text-primary" : "text-muted-foreground")} />
                            <span>
                              <span className="block font-medium">{option.label}</span>
                              <span className="block text-xs text-muted-foreground">{option.description}</span>
                            </span>
                          </ChoiceButton>
                        );
                      })}
                    </div>
                  </motion.div>
                )}

                {customizeStep === "topic" && (
                  <motion.div
                    key="topic"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                  >
                    <TopicGroup label="Interests" topics={interestTopics} selectedId={topicId} onSelect={setTopicId} />
                    {adjacentTopics.length > 0 && (
                      <TopicGroup
                        label="Related"
                        topics={adjacentTopics}
                        selectedId={topicId}
                        onSelect={setTopicId}
                        className="mt-4"
                      />
                    )}
                    <CustomTopicField
                      value={customTopic}
                      selected={isCustomTopicSelected}
                      onChange={(value) => {
                        setCustomTopic(value);
                        if (value.trim().length > 0) {
                          setTopicId(CUSTOM_TOPIC_ID);
                        } else if (topicId === CUSTOM_TOPIC_ID) {
                          setTopicId(topicOptions[0]?.id ?? "interest-philosophy");
                        }
                      }}
                      onSelect={() => {
                        if (trimmedCustomTopic.length > 0) {
                          setTopicId(CUSTOM_TOPIC_ID);
                        }
                      }}
                    />
                  </motion.div>
                )}

                {customizeStep === "length" && (
                  <motion.div
                    key="length"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                  >
                    <SegmentedControl
                      layoutId="reading-length"
                      options={lengthOptions.map((option) => ({
                        id: option.id,
                        label: option.label,
                        detail: option.detail,
                      }))}
                      value={length}
                      onChange={(value) => setLength(value as ReadingLength)}
                    />
                  </motion.div>
                )}

                {customizeStep === "difficulty" && (
                  <motion.div
                    key="difficulty"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                  >
                    <SegmentedControl
                      layoutId="reading-difficulty"
                      options={difficultyOptions.map((option) => ({
                        id: option.id,
                        label: option.label,
                        detail: option.adjustment,
                      }))}
                      value={difficulty}
                      onChange={(value) => setDifficulty(value as DifficultyMode)}
                      compact
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            <div className="flex gap-2 px-1">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1 rounded-full"
                onClick={() => {
                  if (customizeIndex === 0) {
                    setStage("choice");
                    return;
                  }
                  setCustomizeStep(CUSTOMIZE_STEPS[customizeIndex - 1]);
                }}
              >
                Back
              </Button>
              <Button
                type="button"
                className="h-11 flex-1 rounded-full"
                onClick={() => {
                  if (customizeIndex >= CUSTOMIZE_STEPS.length - 1) {
                    setStage("review");
                    return;
                  }
                  setCustomizeStep(CUSTOMIZE_STEPS[customizeIndex + 1]);
                }}
              >
                {customizeIndex >= CUSTOMIZE_STEPS.length - 1 ? "Review" : "Next"}
              </Button>
            </div>
          </motion.section>
        )}

        {stage === "review" && (
          <motion.section
            key="review"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-xl font-bold tracking-tight text-balance">
                  {articleFor(selectedFormat.label)} {selectedFormat.label.toLowerCase()} on {selectedTopicLabel}
                </h2>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
              <ReviewItem label="Format" value={selectedFormat.label} />
              <ReviewItem
                label="Topic"
                value={selectedTopicSource ? `${selectedTopicSource} · ${selectedTopicLabel}` : selectedTopicLabel}
              />
              <ReviewItem label="Length" value={`${selectedLength.label} · ${selectedLength.detail}`} />
              <ReviewItem label="Difficulty" value={selectedDifficulty.label} />
              <ReviewItem label="Level" value={proficiency?.level ?? "From profile"} />
            </dl>

            <div className="mt-6 flex gap-2">
              {!preset && <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={() => setStage("customize")}>Back</Button>}
              <Button type="button" className="h-11 flex-1 rounded-full" onClick={startGeneration}>
                Start
              </Button>
            </div>
          </motion.section>
        )}

        {stage === "generating" && (
          <motion.section
            key="generating"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={cn(SURFACE_CARD, "p-5")}
          >
            <div className="flex items-center gap-3">
              <div className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                {generationError
                  ? <TriangleAlert className="size-5 text-destructive" />
                  : <Loader2 className="size-5 animate-spin" />}
              </div>
              <div className="min-w-0">
                <p className="font-semibold">
                  {generationError
                    ? "Could not create reading"
                    : generationSteps[currentGenerationStep]?.label ?? "Creating"}
                </p>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">
                  {selectedFormat.label} · {selectedTopicLabel} · {selectedDifficulty.label}
                </p>
              </div>
            </div>

            {generationError && (
              <p className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <span className="block font-medium">We couldn&apos;t finish this reading. Your choices are still here.</span>
                <span className="mt-1 block text-xs opacity-85">{generationError}</span>
              </p>
            )}

            <ul className="mt-5 space-y-2">
              {generationSteps.map((step, index) => {
                const isDone = !generationError && index < currentGenerationStep;
                const isCurrent = !generationError && index === currentGenerationStep;
                return (
                  <li
                    key={step.status}
                    className={cn(
                      "flex items-center gap-3 text-sm transition-colors",
                      isDone || isCurrent ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    <span className="grid size-5 shrink-0 place-items-center">
                      {isDone ? (
                        <Check className="size-3.5 text-primary" strokeWidth={2.5} />
                      ) : isCurrent ? (
                        <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                      ) : (
                        <span className="size-1.5 rounded-full bg-border" />
                      )}
                    </span>
                    {step.label}
                  </li>
                );
              })}
            </ul>

            {generationError && (
              <div className="mt-6 flex gap-2">
                <Button type="button" variant="outline" className="h-11 flex-1 rounded-full" onClick={() => setStage("review")}>
                  Back
                </Button>
                <Button type="button" className="h-11 flex-1 rounded-full" onClick={startGeneration}>
                  Try again
                </Button>
              </div>
            )}
          </motion.section>
        )}

        {stage === "ready" && (
          <motion.section
            key="ready"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {readingLabSession?.status === "ready" && (
              <ReadingLabReader
                session={readingLabSession}
                readerContentRef={readerContentRef}
                markedRead={Boolean(readingLabSession.consumedAt || markedReadSessionId === readingLabSession._id)}
                markingRead={markingRead}
                markReadError={markReadError}
                onMarkRead={handleMarkRead}
                onExit={onExit}
                proficiencyLevel={profile?.proficiencyLevel}
                savedTermIds={savedTermIds}
                onPracticeSavedTerms={() => {
                  if (!readingLabSession || savedTermIds.length === 0) return;
                  captureReadingLabInteraction(readingLabSession._id, "practice_saved_terms", {
                    "practice.term_count": savedTermIds.length,
                  });
                  router.push(`/practice?terms=${savedTermIds.slice(0, 5).join(",")}`);
                }}
              />
            )}
            <AnimatePresence>
              {selection && (
                <ReadingSelectionPopover
                  selectedText={selection.text}
                  contextSentence={selection.context}
                  position={selection.position}
                  onClose={clearSelection}
                  onAskAI={onAskAI}
                  readingLabSessionId={readingLabSession?._id}
                />
              )}
            </AnimatePresence>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}

export { ReadingLabEmptyEntry };

function ChoiceButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 rounded-xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        selected
          ? "border-primary bg-primary-soft text-primary-soft-foreground shadow-sm ring-1 ring-primary/25"
          : "border-border/70 bg-background hover:border-border hover:bg-muted/20",
      )}
    >
      {children}
    </button>
  );
}

function TopicGroup({
  label,
  topics,
  selectedId,
  onSelect,
  className,
}: {
  label: string;
  topics: TopicOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="mb-2 text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {topics.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => onSelect(topic.id)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              selectedId === topic.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted/60 text-foreground hover:bg-muted",
            )}
          >
            {topic.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function CustomTopicField({
  value,
  selected,
  onChange,
  onSelect,
}: {
  value: string;
  selected: boolean;
  onChange: (value: string) => void;
  onSelect: () => void;
}) {
  const hasValue = value.trim().length > 0;

  return (
    <div className="mt-5">
      <div
        className={cn(
          "rounded-2xl border p-3 transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)]",
          selected
            ? "border-primary bg-primary-soft shadow-sm ring-1 ring-primary/20"
            : "border-border/60 bg-muted/25 focus-within:border-primary/40 focus-within:bg-background focus-within:ring-2 focus-within:ring-primary/15",
        )}
      >
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
              selected ? "border-primary/20 bg-primary text-primary-foreground" : "border-border/60 bg-background text-muted-foreground",
            )}
          >
            {selected ? <Check className="size-4" /> : <Type className="size-4" />}
          </div>

          <label className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Make it about</span>
            <textarea
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onFocus={onSelect}
              rows={2}
              placeholder="a topic, question, situation, or argument"
              className="mt-1 block min-h-12 w-full resize-none bg-transparent text-sm font-medium leading-5 text-foreground outline-none placeholder:text-muted-foreground/55"
            />
          </label>

          <button
            type="button"
            onClick={onSelect}
            disabled={!hasValue}
            className={cn(
              "mt-0.5 shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              selected
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground enabled:hover:bg-primary enabled:hover:text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            {selected ? "Using" : "Use"}
          </button>
        </div>
      </div>
    </div>
  );
}

function SegmentedControl({
  layoutId,
  options,
  value,
  onChange,
  compact,
}: {
  layoutId: string;
  options: Array<{ id: string; label: string; detail: string }>;
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <div className={cn(CONTROL_PILL, "grid w-full", compact ? "grid-cols-3" : "grid-cols-3")}>
      {options.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={cn(
              "relative rounded-full px-2 py-2.5 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              compact ? "py-2" : "py-2.5",
            )}
          >
            {selected && (
              <motion.div
                layoutId={layoutId}
                className="absolute inset-0 rounded-full bg-primary shadow-sm"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className={cn("relative z-10 block text-sm font-medium", selected ? "text-primary-foreground" : "text-muted-foreground")}>
              {option.label}
            </span>
            <span
              className={cn(
                "relative z-10 mt-0.5 block text-[10px] font-medium uppercase tracking-wide",
                selected ? "text-primary-foreground/70" : "text-muted-foreground/70",
              )}
            >
              {option.detail}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </>
  );
}
