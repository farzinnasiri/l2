"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Check,
  FileText,
  MessageSquareText,
  Newspaper,
  PenLine,
  Sparkles,
  Type,
} from "lucide-react";
import { INTEREST_AREA_LABELS, PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import { clearSelectionHighlight, showSelectionHighlight } from "@/domains/reading/ui/selection-highlight";
import { ReadingLabReader } from "@/domains/reading/ui/reading-lab-reader";
import { cn } from "@/lib/utils";
import { extractSentenceSelectionContext } from "@/domains/reading/selection";
import type { LearningProfile } from "@/domains/learning-profile/model";
import type { ReadingLabSession, ReadingSelection } from "@/domains/reading/model";
import type { ReadingActivityLaunch } from "@/domains/learning-plan/model";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { useRouter } from "next/navigation";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";
import { ADJACENT_TOPICS } from "@/domains/reading/lab/topics";
import {
  readingLabPreviousStage,
  readingLabProgress,
  READING_LAB_SETUP_STAGES,
  type ReadingLabSetupStage,
} from "@/domains/reading/lab/setup";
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

type ReadingFormat = "essay" | "article" | "dialogue" | "letter";
type ReadingLength = "short" | "medium" | "long";
type DifficultyMode = "simple" | "adaptive" | "challenge";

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
  const [stage, setStage] = useState<ReadingLabSetupStage>(initialSession ? "ready" : preset ? "review" : "choice");
  const [format, setFormat] = useState<ReadingFormat>(preset?.format ?? "essay");
  const [topicId, setTopicId] = useState(preset ? CUSTOM_TOPIC_ID : topicOptions[0]?.id ?? "interest-philosophy");
  const [customTopic, setCustomTopic] = useState(preset?.topic ?? "");
  const [length, setLength] = useState<ReadingLength>(preset?.length ?? "medium");
  const [difficulty, setDifficulty] = useState<DifficultyMode>(preset?.difficulty ?? "adaptive");
  const direction = useSessionSetupDirection(stage, READING_LAB_SETUP_STAGES);
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [completedSession, setCompletedPiece] = useState<ReadingLabSession | null>(initialSession);
  const [selection, setSelection] = useState<ReadingSelection | null>(null);
  const clearSelection = useCallback(() => {
    clearSelectionHighlight();
    setSelection(null);
    window.getSelection()?.removeAllRanges();
  }, []);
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

  useEffect(() => {
    if (!preset || initialSession) return;

    setStage("review");
    setFormat(preset.format);
    setTopicId(CUSTOM_TOPIC_ID);
    setCustomTopic(preset.topic);
    setLength(preset.length);
    setDifficulty(preset.difficulty);
    setGenerationError(null);
  }, [initialSession, preset]);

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
  const progress = readingLabProgress(stage);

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
    clearSelection();
  }, [clearSelection, initialSession, generalConversationId]);

  useEffect(() => {
    if (stage !== "ready") return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const handleSelectionChange = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const browserSelection = window.getSelection();
        if (!browserSelection || browserSelection.isCollapsed) {
          clearSelection();
          return;
        }
        if (!readerContentRef.current) {
          clearSelection();
          return;
        }
        const selectedText = browserSelection.toString().trim().replace(/\s+/g, " ");
        if (!selectedText) {
          clearSelection();
          return;
        }

        const wordCount = selectedText.split(/\s+/).filter(Boolean).length;
        if (wordCount > MAX_SELECTION_WORDS) {
          clearSelection();
          return;
        }

        const range = browserSelection.getRangeAt(0);
        if (!readerContentRef.current.contains(range.commonAncestorContainer)) {
          clearSelection();
          return;
        }

        const elementForNode = (node: Node) => node.nodeType === Node.ELEMENT_NODE
          ? node as Element
          : node.parentElement;
        const sourceStart = elementForNode(range.startContainer)?.closest("[data-reading-source]");
        const sourceEnd = elementForNode(range.endContainer)?.closest("[data-reading-source]");
        if (!sourceStart || sourceStart !== sourceEnd) {
          clearSelection();
          return;
        }

        const rect = range.getBoundingClientRect();
        const fullText = sourceStart.textContent ?? "";
        const prefixRange = range.cloneRange();
        prefixRange.selectNodeContents(sourceStart);
        prefixRange.setEnd(range.startContainer, range.startOffset);
        const selectionStart = prefixRange.toString().length;
        showSelectionHighlight(range);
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
      clearSelection();
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("pointerdown", handlePointerDown);
      clearSelectionHighlight();
    };
  }, [clearSelection, stage]);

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

  const goToPreviousSetupStage = () => {
    const previous = readingLabPreviousStage(stage);
    if (previous === "exit") {
      onExit();
      return;
    }
    setStage(previous);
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
    <SessionSetupShell
      onExit={onExit}
      exitDisabled={stage === "generating" && !generationError}
      progress={progress}
      className={stage === "ready" ? "max-w-3xl" : "max-w-2xl"}
    >
      {stage === "generating" ? (
        <SessionSetupStatus
          title={generationError ? "Could not create reading" : generationSteps[currentGenerationStep]?.label ?? "Creating"}
          detail={`${selectedFormat.label} · ${selectedTopicLabel} · ${selectedDifficulty.label}`}
          error={generationError ? `We couldn’t finish this reading. Your choices are still here. ${generationError}` : null}
          steps={generationError ? undefined : generationSteps.map((step) => ({ id: step.status, label: step.label }))}
          activeStep={currentGenerationStep}
          onBack={generationError ? () => setStage("review") : undefined}
          onRetry={generationError ? startGeneration : undefined}
        />
      ) : stage === "ready" ? (
        <div className="space-y-4">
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
        </div>
      ) : (
        <AnimatePresence mode="wait" custom={direction}>
          {stage === "choice" && (
            <SessionSetupStage key="choice" direction={direction}>
              <SessionSetupHeading>New reading</SessionSetupHeading>
              <div className="mt-5 space-y-2">
                <SessionSetupChoice
                  onClick={startSurprise}
                  emphasis="primary"
                  icon={<Sparkles className="size-4" />}
                  title="Surprise me"
                />
                <SessionSetupChoice
                  onClick={() => {
                    setRelatedSeed(Math.floor(Math.random() * 4294967296));
                    setStage("format");
                  }}
                  icon={<PenLine className="size-4" />}
                  title="I'll choose"
                  description="You pick everything"
                />
              </div>
            </SessionSetupStage>
          )}

          {stage === "format" && (
            <SessionSetupStage key="format" direction={direction}>
              <SessionSetupHeading>Format</SessionSetupHeading>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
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
              <SessionSetupActions onBack={goToPreviousSetupStage} onContinue={() => setStage("topic")} />
            </SessionSetupStage>
          )}

          {stage === "topic" && (
            <SessionSetupStage key="topic" direction={direction}>
              <SessionSetupHeading>Topic</SessionSetupHeading>
              <div className="mt-5">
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
              </div>
              <SessionSetupActions onBack={goToPreviousSetupStage} onContinue={() => setStage("length")} />
            </SessionSetupStage>
          )}

          {stage === "length" && (
            <SessionSetupStage key="length" direction={direction}>
              <SessionSetupHeading>Length</SessionSetupHeading>
              <div className="mt-6">
                <SessionSetupSegmentedControl
                  layoutId="reading-length"
                  options={lengthOptions.map((option) => ({
                    id: option.id,
                    label: option.label,
                    detail: option.detail,
                  }))}
                  value={length}
                  onChange={setLength}
                />
              </div>
              <SessionSetupActions onBack={goToPreviousSetupStage} onContinue={() => setStage("support")} />
            </SessionSetupStage>
          )}

          {stage === "support" && (
            <SessionSetupStage key="support" direction={direction}>
              <SessionSetupHeading>Support</SessionSetupHeading>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">How far should this reading stretch your current level?</p>
              <div className="mt-6">
                <SessionSetupSegmentedControl
                  layoutId="reading-difficulty"
                  options={difficultyOptions.map((option) => ({
                    id: option.id,
                    label: option.label,
                    detail: option.adjustment,
                  }))}
                  value={difficulty}
                  onChange={setDifficulty}
                />
              </div>
              <SessionSetupActions onBack={goToPreviousSetupStage} onContinue={() => setStage("review")} continueLabel="Review" />
            </SessionSetupStage>
          )}

          {stage === "review" && (
            <SessionSetupStage key="review" direction={direction}>
              <SessionSetupHeading>
                {articleFor(selectedFormat.label)} {selectedFormat.label.toLowerCase()} on {selectedTopicLabel}
              </SessionSetupHeading>
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
                <ReviewItem label="Format" value={selectedFormat.label} />
                <ReviewItem
                  label="Topic"
                  value={selectedTopicSource ? `${selectedTopicSource} · ${selectedTopicLabel}` : selectedTopicLabel}
                />
                <ReviewItem label="Length" value={`${selectedLength.label} · ${selectedLength.detail}`} />
                <ReviewItem label="Support" value={selectedDifficulty.label} />
                <ReviewItem label="Level" value={proficiency?.level ?? "From profile"} />
              </dl>
              <SessionSetupActions
                onBack={goToPreviousSetupStage}
                showBack={!preset}
                onContinue={startGeneration}
                continueLabel="Start"
              />
            </SessionSetupStage>
          )}
        </AnimatePresence>
      )}
    </SessionSetupShell>
  );
}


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

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </>
  );
}
