"use client";

import { useEffect, useMemo, useState } from "react";
import type { RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  Check,
  CircleDashed,
  CloudFog,
  Languages,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Puzzle,
  Volume2,
  VolumeX,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SemanticReflectionSlider } from "@/components/ui/semantic-reflection-slider";
import { Speed } from "@/platform/audio/model";
import { TTSSegment, useTTS } from "@/platform/audio/tts-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import type { ReadingLabSession } from "@/domains/reading/model";
import { cn } from "@/lib/utils";
import { captureReadingLabInteraction } from "@/domains/reading/client/reading-lab-observability";
import {
  parseReadingLabPlaybackSegmentId,
  readingLabPlaybackSegments,
} from "@/domains/reading/playback";

type ComprehensionEstimate = "main_idea" | "few_gaps" | "partial" | "mostly_lost";

const playbackSpeeds: Array<{ value: Speed; label: string }> = [
  { value: Speed.Slow, label: "Slow" },
  { value: Speed.Normal, label: "Normal" },
  { value: Speed.Fast, label: "Fast" },
];

const comprehensionOptions = [
  {
    value: "mostly_lost",
    label: "Most of it stayed unclear.",
    shortLabel: "Mostly unclear",
    detail: "I caught a few words, but not enough to follow the piece.",
    color: "oklch(0.55 0.025 252)",
    icon: CloudFog,
  },
  {
    value: "partial",
    label: "I could follow parts of it.",
    shortLabel: "Some parts",
    detail: "Some sections made sense, while others were hard to connect.",
    color: "oklch(0.64 0.16 45)",
    icon: Puzzle,
  },
  {
    value: "few_gaps",
    label: "I understood it with a few gaps.",
    shortLabel: "A few gaps",
    detail: "The piece was clear overall, with a few words or moments missing.",
    color: "oklch(0.68 0.14 84)",
    icon: CircleDashed,
  },
  {
    value: "main_idea",
    label: "The main idea came through clearly.",
    shortLabel: "Main idea clear",
    detail: "I understood what the piece was saying, even if I missed some detail.",
    color: "oklch(0.54 0.15 151)",
    icon: Lightbulb,
  },
] satisfies Array<{
  value: ComprehensionEstimate;
  label: string;
  shortLabel: string;
  detail: string;
  color: string;
  icon: typeof Lightbulb;
}>;

function paragraphIndexForSegment(segmentId: string | null) {
  if (!segmentId) return null;
  return parseReadingLabPlaybackSegmentId(segmentId)?.paragraphIndex ?? null;
}

export function ReadingLabReader({
  session,
  readerContentRef,
  markedRead,
  markingRead,
  markReadError,
  onMarkRead,
  onExit,
  proficiencyLevel,
  savedTermIds,
  onPracticeSavedTerms,
}: {
  session: ReadingLabSession;
  readerContentRef: RefObject<HTMLDivElement | null>;
  markedRead: boolean;
  markingRead: boolean;
  markReadError: string | null;
  onMarkRead: () => Promise<boolean>;
  onExit: () => void;
  proficiencyLevel?: number;
  savedTermIds: string[];
  onPracticeSavedTerms: () => void;
}) {
  const { playSound } = useSoundEffects();
  const { playSequence, stop: stopReadingAudio, speed } = useTTS();
  const startReading = useMutation(api.domains.reading.lab_interface.startReading);
  const recordComprehension = useMutation(api.domains.reading.lab_interface.recordComprehension);
  const [showTranslations, setShowTranslations] = useState(false);
  const [reflectionVisible, setReflectionVisible] = useState(false);
  const [selectedEstimate, setSelectedEstimate] = useState<ComprehensionEstimate | null>(session.comprehensionEstimate ?? null);
  const [savingEstimate, setSavingEstimate] = useState(false);
  const [exitAfterReflection, setExitAfterReflection] = useState(false);
  const [reflectionError, setReflectionError] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [supportNeeded, setSupportNeeded] = useState(false);
  const [startingReading, setStartingReading] = useState(false);
  const [startReadingError, setStartReadingError] = useState<string | null>(null);
  const segments = useMemo(
    () => readingLabPlaybackSegments(session, showTranslations),
    [session, showTranslations],
  );
  const segmentIds = useMemo(() => segments.map((segment) => segment.id), [segments]);

  useEffect(() => {
    document.documentElement.dataset.readingFocus = focusMode ? "true" : "false";
    return () => {
      delete document.documentElement.dataset.readingFocus;
    };
  }, [focusMode]);

  const handleFinish = async () => {
    const completed = await onMarkRead();
    if (completed) {
      playSound("hero.complete");
      setSelectedEstimate(session.comprehensionEstimate ?? null);
      setReflectionError(null);
      setExitAfterReflection(true);
      setReflectionVisible(true);
    } else {
      playSound("notification.warning");
    }
  };

  const submitComprehension = async () => {
    if (!selectedEstimate || savingEstimate) return;
    setSavingEstimate(true);
    try {
      const result = await recordComprehension({ id: session._id, estimate: selectedEstimate });
      playSound("interaction.confirm");
      setReflectionVisible(false);
      setExitAfterReflection(false);
      if (result.recommendedAction === "reread_with_support") {
        stopReadingAudio();
        setShowTranslations(true);
        setSupportNeeded(true);
        captureReadingLabInteraction(session._id, "reflection_support", {
          "reading.comprehension_estimate": selectedEstimate,
        });
      } else if (exitAfterReflection) {
        onExit();
      }
    } catch (error) {
      playSound("notification.warning");
      setReflectionError(error instanceof Error ? error.message : "Could not save this reflection.");
    } finally {
      setSavingEstimate(false);
    }
  };

  const skipComprehension = () => {
    playSound("overlay.close");
    setSelectedEstimate(null);
    setReflectionVisible(false);
    setExitAfterReflection(false);
    if (exitAfterReflection) onExit();
  };

  const replayWithSupport = () => {
    setSupportNeeded(false);
    void playSequence(segments, { speedOverride: speed, startIndex: 0 });
  };

  if (session.orientation && !session.startedReadingAt) {
    return (
      <article className="grid min-h-[24rem] place-items-center overflow-clip rounded-[2rem] border border-border/60 bg-background/90 px-6 text-center shadow-[0_18px_60px_-52px_rgba(0,0,0,0.65)]">
        <div className="max-w-md">
          <BookOpen className="mx-auto size-6 text-primary" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight">{session.title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Start with L2’s short orientation below. The reading will open when you are ready.</p>
          <Button
            type="button"
            className="mt-5 rounded-full px-6"
            disabled={startingReading}
            onClick={async () => {
              if (startingReading) return;
              setStartingReading(true);
              setStartReadingError(null);
              try {
                await startReading({ id: session._id });
                playSound("overlay.open");
              } catch (error) {
                setStartReadingError(error instanceof Error ? error.message : "Could not open the reading.");
                playSound("notification.error");
              } finally {
                setStartingReading(false);
              }
            }}
          >
            {startingReading ? <Loader2 className="animate-spin" /> : <BookOpen />}
            Open reading
          </Button>
          {startReadingError && <p className="mt-3 text-sm text-destructive">{startReadingError}</p>}
        </div>
      </article>
    );
  }

  return (
    <article className="overflow-clip rounded-[2rem] border border-border/60 bg-background/90 shadow-[0_18px_60px_-52px_rgba(0,0,0,0.65)]">
      <div className="sticky top-24 z-20 flex min-h-16 flex-wrap items-center gap-2 border-b border-border/55 bg-background/92 px-3 py-2 backdrop-blur-xl sm:px-5">
        <div className="mr-auto hidden items-center gap-2 text-xs font-semibold text-muted-foreground sm:flex">
          <BookOpen className="size-4 text-primary" />
          <span>Reading</span>
        </div>
        <div className="ml-auto flex items-center gap-1">
          <ReadingListenControl segments={segments} session={session} proficiencyLevel={proficiencyLevel} />
          <button
            type="button"
            onClick={() => {
              stopReadingAudio();
              playSound("interaction.toggle");
              setShowTranslations((value) => !value);
            }}
            aria-label={showTranslations ? "Hide translation" : "Show translation"}
            aria-pressed={showTranslations}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
              showTranslations ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <Languages className="size-4" />
            <span>{showTranslations ? "Hide" : "Translate"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playSound(focusMode ? "overlay.collapse" : "overlay.expand");
              captureReadingLabInteraction(
                session._id,
                focusMode ? "focus_exit" : "focus_enter",
              );
              setFocusMode((value) => !value);
            }}
            aria-label={focusMode ? "Exit reading focus" : "Enter reading focus"}
            aria-pressed={focusMode}
            className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          >
            {focusMode ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
        </div>
      </div>

      <ReadingContent
        session={session}
        showTranslations={showTranslations}
        readerContentRef={readerContentRef}
        segmentIds={segmentIds}
      />

      <div className="mx-auto max-w-[46rem] px-5 pb-12 sm:px-10 sm:pb-14">
        {reflectionError && <p className="mt-4 text-sm text-destructive">{reflectionError}</p>}
        {supportNeeded && (
          <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm">
            <p className="font-semibold">Translations are on for a supported second pass.</p>
            <p className="mt-1 text-muted-foreground">Read again at your pace, or replay the piece from the beginning.</p>
            <Button type="button" variant="outline" onClick={replayWithSupport} className="mt-3 rounded-full">
              <Volume2 /> Replay reading
            </Button>
          </div>
        )}

        <div className="mt-10 border-t border-border/60 pt-6">
          {!markedRead && (
            <Button
              type="button"
              onClick={() => void handleFinish()}
              disabled={markingRead}
              className="h-11 w-full rounded-full"
            >
              {markingRead ? <Loader2 className="animate-spin" /> : <Check />}
              Mark as read
            </Button>
          )}

          <AnimatePresence initial={false} mode="wait">
            {markedRead && !reflectionVisible && (
              <motion.div
                key="completion-actions"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-wrap justify-end gap-2"
              >
                {savedTermIds.length > 0 && (
                  <Button type="button" variant="outline" onClick={onPracticeSavedTerms} className="rounded-full px-6">
                    Practice saved terms ({savedTermIds.length})
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={() => {
                    setSelectedEstimate(session.comprehensionEstimate ?? null);
                    setReflectionError(null);
                    setExitAfterReflection(true);
                    setReflectionVisible(true);
                  }}
                  className="rounded-full px-6"
                >
                  Done
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
          {markReadError && <p className="mt-2 text-sm text-destructive">{markReadError}</p>}
        </div>
      </div>

      <Dialog
        sound={false}
        open={reflectionVisible}
        onOpenChange={(open) => {
          if (!open && reflectionVisible) {
            const shouldExit = exitAfterReflection;
            setSelectedEstimate(null);
            setExitAfterReflection(false);
            setReflectionVisible(false);
            if (shouldExit) onExit();
          }
        }}
      >
        <DialogContent
          overlayClassName="bg-background/35 backdrop-blur-[5px]"
          className="max-h-[min(92dvh,38rem)] gap-0 overflow-x-hidden overflow-y-auto rounded-[1.75rem] p-0 sm:max-w-xl"
        >
          <DialogHeader className="border-b border-border/60 px-5 pb-4 pt-6 text-left sm:px-7">
            <DialogTitle className="pr-10 text-xl leading-tight tracking-[-0.025em]">
              How clear did it feel?
            </DialogTitle>
            <DialogDescription className="sr-only">Optionally reflect on how much of the reading you understood.</DialogDescription>
          </DialogHeader>
          <div className="px-5 py-6 sm:px-7">
            <ComprehensionReflection
              selected={selectedEstimate}
              saving={savingEstimate}
              onChange={setSelectedEstimate}
              onContinue={() => void submitComprehension()}
              onSkip={skipComprehension}
            />
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}

function ReadingListenControl({
  segments,
  session,
  proficiencyLevel,
}: {
  segments: TTSSegment[];
  session: ReadingLabSession;
  proficiencyLevel?: number;
}) {
  const { playSequence, stop, speed, isPlaying, isLoading, currentSpeed, activeSegmentId, sequenceIndex } = useTTS();
  const segmentIds = useMemo(() => new Set(segments.map((segment) => segment.id)), [segments]);
  const isActive = activeSegmentId !== null && segmentIds.has(activeSegmentId);
  const isThisPlaying = isPlaying && isActive;
  const isThisLoading = isLoading && isActive;
  const selectedSpeed = isActive ? currentSpeed ?? speed : speed;
  const startIndex = isActive && sequenceIndex !== null ? sequenceIndex : 0;
  const telemetryContext = {
    surface: "reading_lab",
    sessionId: String(session._id),
    proficiencyLevel,
    targetLevel: session.scenario?.targetLevel,
    difficulty: session.request.difficulty,
  };

  const toggle = () => {
    if (isThisPlaying) return stop();
    if (!isThisLoading) void playSequence(segments, { speedOverride: selectedSpeed, startIndex, telemetryContext });
  };

  return (
    <div className={cn("flex items-center rounded-full p-0.5 transition-colors", isActive && "bg-primary/8")}>
      <AnimatePresence initial={false}>
        {isActive && (
          <motion.div
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-0.5 whitespace-nowrap pl-1">
              {playbackSpeeds.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => void playSequence(segments, { speedOverride: option.value, startIndex, telemetryContext })}
                  className={cn(
                    "h-7 rounded-full px-2 text-[10px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    selectedSpeed === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={toggle}
        aria-label={isThisPlaying ? "Stop reading audio" : "Listen to reading"}
        disabled={isLoading && !isActive}
        className={cn(
          "flex h-9 shrink-0 items-center gap-2 rounded-full px-3 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          isActive ? "text-primary" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        )}
      >
        {isThisLoading ? <Loader2 className="size-4 animate-spin" /> : isThisPlaying ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        <span>{isThisPlaying ? "Stop" : "Listen"}</span>
      </button>
    </div>
  );
}

function ReadingContent({
  session,
  showTranslations,
  readerContentRef,
  segmentIds,
}: {
  session: ReadingLabSession;
  showTranslations: boolean;
  readerContentRef: RefObject<HTMLDivElement | null>;
  segmentIds: string[];
}) {
  const paragraphs = session.paragraphs ?? [];
  const { activeSegmentId } = useTTS();
  const activeParagraphIndex = paragraphIndexForSegment(activeSegmentId);

  useEffect(() => {
    if (!activeSegmentId || !segmentIds.includes(activeSegmentId)) return;
    const activeElement = readerContentRef.current?.querySelector(`[data-paragraph-index="${activeParagraphIndex}"]`);
    activeElement?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeParagraphIndex, activeSegmentId, readerContentRef, segmentIds]);

  return (
    <div
      ref={readerContentRef}
      data-reading-mode="read"
      className="mx-auto max-w-[46rem] px-5 pb-4 pt-8 sm:px-10 sm:pt-12"
    >
      <h1 className="text-balance text-[2rem] font-bold leading-[1.08] tracking-[-0.035em] text-foreground sm:text-[2.5rem]">
        {session.title}
      </h1>

      <div className="mt-8 space-y-7 text-[1.05rem] leading-[1.82] text-foreground sm:text-[1.125rem]">
        {paragraphs.map((paragraph) => {
          return (
            <div
              key={`${paragraph.index}-${paragraph.text}`}
              data-paragraph-index={paragraph.index}
              className={cn(
                "rounded-xl transition-colors duration-200",
                activeParagraphIndex === paragraph.index && "bg-primary/8 px-2 py-1 -mx-2",
              )}
            >
              <div data-reading-source>
                <ReadingMarkdownBlock markdown={paragraph.markdown ?? paragraph.text} />
              </div>

              <AnimatePresence initial={false}>
                {showTranslations && (
                  <motion.div
                    initial={{ opacity: 0, height: 0, y: -4 }}
                    animate={{ opacity: 1, height: "auto", y: 0 }}
                    exit={{ opacity: 0, height: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 space-y-1 border-l border-border pl-3 text-sm leading-relaxed text-muted-foreground">
                      {paragraph.sentences.map((sentence) => (
                        <p key={sentence.index}>{sentence.translation}</p>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

    </div>
  );
}

function ReadingMarkdownBlock({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      skipHtml
      components={{
        p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0">{children}</p>,
        h1: ({ children }) => <h2 className="mb-3 mt-7 text-2xl font-bold leading-tight first:mt-0">{children}</h2>,
        h2: ({ children }) => <h2 className="mb-3 mt-7 text-xl font-bold leading-tight first:mt-0">{children}</h2>,
        h3: ({ children }) => <h3 className="mb-2 mt-6 text-lg font-bold first:mt-0">{children}</h3>,
        ul: ({ children }) => <ul className="my-4 list-disc space-y-2 pl-6">{children}</ul>,
        ol: ({ children }) => <ol className="my-4 list-decimal space-y-2 pl-6">{children}</ol>,
        li: ({ children }) => <li className="pl-1">{children}</li>,
        blockquote: ({ children }) => <blockquote className="my-5 border-l-2 border-primary/35 pl-4 italic text-foreground/80">{children}</blockquote>,
        strong: ({ children }) => <strong className="font-bold">{children}</strong>,
        em: ({ children }) => <em className="italic">{children}</em>,
        a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer noopener" className="underline decoration-primary/40 underline-offset-2">{children}</a>,
        code: ({ children }) => <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
        pre: ({ children }) => <pre className="my-4 overflow-x-auto rounded-xl bg-muted/65 p-4 text-[0.9em] leading-relaxed">{children}</pre>,
        hr: () => <hr className="my-7 border-border/70" />,
        table: ({ children }) => <div className="my-5 overflow-x-auto"><table className="w-full border-collapse text-left text-[0.9em]">{children}</table></div>,
        th: ({ children }) => <th className="border border-border bg-muted/50 px-3 py-2 font-semibold">{children}</th>,
        td: ({ children }) => <td className="border border-border px-3 py-2 align-top">{children}</td>,
      }}
    >
      {markdown}
    </ReactMarkdown>
  );
}

function ComprehensionReflection({
  selected,
  saving,
  onChange,
  onContinue,
  onSkip,
}: {
  selected: ComprehensionEstimate | null;
  saving: boolean;
  onChange: (estimate: ComprehensionEstimate) => void;
  onContinue: () => void;
  onSkip: () => void;
}) {
  const { playSound } = useSoundEffects();

  const chooseEstimate = (estimate: ComprehensionEstimate) => {
    if (estimate === selected) return;
    onChange(estimate);
    playSound("interaction.subtle");
  };

  return (
    <div className="min-w-0 max-w-full">
      <div className="min-w-0 max-w-full">
        <SemanticReflectionSlider
          value={selected}
          options={comprehensionOptions}
          onChange={chooseEstimate}
          ariaLabel="How clearly the reading came through"
          emptyLabel="Choose the closest answer"
          emptyDetail="This is optional."
        />
      </div>
      <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
        <Button type="button" variant="ghost" onClick={onSkip} disabled={saving} className="mr-auto rounded-full px-4">
          Not now
        </Button>
        <Button type="button" onClick={onContinue} disabled={!selected || saving} className="rounded-full px-5">
          {saving && <Loader2 className="animate-spin" />}
          Done
        </Button>
      </div>
    </div>
  );
}
