"use client";

import type React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    ArrowLeft,
    Bookmark,
    BookmarkCheck,
    ChevronLeft,
    ChevronRight,
    Languages,
    LayoutList,
    AlignLeft,
    FileText,
    ExternalLink,
    Headphones,
    MessageCircle
} from "lucide-react";
import { cn, formatCount } from "@/lib/utils";
import type { Reading, ReadingMode, ReadingParagraph, ReadingSentence as ReadingSentenceModel } from "@/domains/reading/model";
import { READING_CONFIG } from "@/domains/reading/config";
import { Button } from "@/components/ui/button";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import type { TTSSegment } from "@/platform/audio/tts-context";
import { FEATURES } from "@/constants/features";
import type { Id } from "../../../../convex/_generated/dataModel";
import { APP_HEADER, CONTROL_PILL, ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import {
    sentencePlaybackSegments,
    sentenceSegmentId,
} from "@/domains/reading/playback";
import { useReaderSession } from "./use-reader-session";
import {
    SequenceListeningControls,
} from "./sequence-listening-controls";
import { SentencePlaybackText } from "./sentence-playback-text";
import { ScreenOverlay } from "@/components/ui/screen-overlay";
import { useHistoryDismiss } from "@/platform/browser/use-history-dismiss";
import { useRef } from "react";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

interface ReadingReaderProps {
    reading: Reading;
    onClose: () => void;
    onUnreadStateChange: () => Promise<void>;
    learningActivityId?: Id<"masteryMissions">;
    onDiscuss?: (source: "reading_header" | "reading_complete" | "reading_selection", selection?: { text: string; context: string }) => void | Promise<void>;
}

// Mode icons
const MODE_ICONS: Record<ReadingMode, typeof LayoutList> = {
    sentence: LayoutList,
    paragraph: AlignLeft,
    article: FileText,
};

export function ReadingReader({ reading, onClose, onUnreadStateChange, learningActivityId, onDiscuss }: ReadingReaderProps) {
    const {
        clearSelection,
        contentRef,
        discuss,
        getCurrentParagraph,
        getCurrentSentence,
        goNextParagraph,
        goNextSentence,
        goPrevParagraph,
        goPrevSentence,
        handleBookmark,
        handleFinish,
        handleListenFirst,
        handleListenFirstComplete,
        handleRevealReading,
        handleStart,
        listenFirstComplete,
        mode,
        paragraphIndex,
        phase,
        progress,
        readTimeMinutes,
        selection,
        sentenceIndex,
        setMode,
        showTranslation,
        totalParagraphs,
        totalSentences,
        toggleTranslation,
    } = useReaderSession({
        reading: reading,
        learningActivityId,
        onUnreadStateChange,
        onDiscuss,
    });
    const backButtonRef = useRef<HTMLButtonElement>(null);
    const { language } = useLanguage();
    useHistoryDismiss(true, onClose);
    const sentencePlayback = sentencePlaybackSegments(reading.paragraphs, showTranslation);
    const listenFirstPlayback = sentencePlaybackSegments(reading.paragraphs, false);
    const paragraphSentenceStartIndex = reading.paragraphs
        .slice(0, paragraphIndex)
        .reduce((total, paragraph) => total + paragraph.sentences.length, 0)
        * (showTranslation ? 2 : 1);

    return (
        <ScreenOverlay
            label={reading.title}
            initialFocusRef={backButtonRef}
            onEscapeKeyDown={() => {
                if (!selection) onClose();
            }}
            className="flex flex-col"
        >
            {/* Header */}
            <div className={`sticky top-0 z-10 ${APP_HEADER}`}>
                <div className="max-w-2xl mx-auto px-4 py-3">
                    <div className="flex items-center justify-between gap-3">
                        <button
                            ref={backButtonRef}
                            onClick={onClose}
                            aria-label={`Close ${reading.title}`}
                            className="-ml-2 flex min-h-11 min-w-0 items-center gap-2 rounded-full px-2 text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                            <ArrowLeft className="size-5 shrink-0" />
                            <h2 className="truncate text-sm font-medium" lang={language}>
                                {reading.title}
                            </h2>
                        </button>

                        <div className="flex items-center gap-2">
                            {onDiscuss && (
                                <button onClick={() => void discuss("reading_header")} className={cn(ICON_BUTTON, "text-muted-foreground hover:bg-muted hover:text-foreground")} aria-label="Discuss this reading with L2">
                                    <MessageCircle className="size-5" />
                                </button>
                            )}
                            {/* Bookmark */}
                            <button
                                onClick={handleBookmark}
                                aria-pressed={reading.isBookmarked}
                                aria-label={reading.isBookmarked ? "Bookmarked" : "Bookmark this reading"}
                                className={cn(
                                    ICON_BUTTON,
                                    reading.isBookmarked
                                        ? "text-learning-warning bg-learning-warning-soft"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                            >
                                {reading.isBookmarked ? (
                                    <BookmarkCheck className="w-5 h-5" />
                                ) : (
                                    <Bookmark className="w-5 h-5" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Progress bar */}
                    <div className="mt-6">
                        <div className="h-1 rounded-full bg-muted overflow-hidden">
                            <motion.div
                                className="h-full bg-primary rounded-full"
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground text-right mt-1">
                            {phase === "listening" ? "Listening preview · progress paused" : `${progress}% complete`}
                        </p>
                    </div>

                    {/* Mode selector */}
                    {phase !== "listening" && (
                        <div className={`${CONTROL_PILL} mx-auto mt-6 flex w-fit gap-1`}>
                            {READING_CONFIG.readingModes.map((m) => {
                                const Icon = MODE_ICONS[m];
                                const isActive = mode === m;

                                return (
                                    <button
                                        key={m}
                                        onClick={() => setMode(m)}
                                        className={cn(
                                            "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-[color,background-color] duration-[var(--duration-fast)]",
                                            isActive
                                                ? "bg-primary text-primary-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Icon className="w-4 h-4" />
                                        <span className="capitalize">{m}</span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Content - scrollable for all modes */}
            <div
                ref={contentRef}
                lang={language}
                className="flex-1 overflow-y-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
            >
                <div className="max-w-2xl mx-auto px-4 py-6 pb-24">
                    <AnimatePresence mode="wait">
                        {/* Start Screen */}
                        {phase === 'start' && (
                            <motion.div
                                key="start"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="flex flex-col items-center justify-center min-h-[50vh] text-center"
                            >
                                <div className={cn(SURFACE_CARD, "w-full max-w-md p-8")}>
                                    <h2 className="text-2xl font-bold mb-2">{reading.title}</h2>
                                    {/* Hook - English primer */}
                                    {reading.hook && (
                                        <p className="text-sm text-muted-foreground/90 mb-3">
                                            💡 {reading.hook}
                                        </p>
                                    )}
                                    <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground mb-6">
                                        <span>{readTimeMinutes} min read</span>
                                        <span>•</span>
                                        <span>
                                            {mode === 'sentence' ? `${totalSentences} sentences` :
                                                mode === 'paragraph' ? formatCount(totalParagraphs, "paragraph") :
                                                    'Full article'}
                                        </span>
                                    </div>
                                    {reading.sources && reading.sources.length > 0 && (
                                        <div className="mb-6 rounded-xl border bg-secondary/20 p-3 text-left">
                                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                Sources
                                            </div>
                                            <div className="space-y-2">
                                                {reading.sources.map((source) => (
                                                    <a
                                                        key={source.url}
                                                        href={source.url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="flex items-start gap-2 text-sm text-primary hover:underline"
                                                    >
                                                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                                        <span className="line-clamp-2">
                                                            {source.publisher ? `${source.publisher}: ` : ""}
                                                            {source.title}
                                                        </span>
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                                        <Button onClick={handleStart} size="lg" className="rounded-full px-8">
                                            Start Reading
                                        </Button>
                                        {FEATURES.TTS_ENABLED && (
                                            <>
                                                <span className="text-sm text-muted-foreground">or</span>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="lg"
                                                    className="rounded-full px-8"
                                                    onClick={handleListenFirst}
                                                >
                                                    <Headphones className="size-4" />
                                                    Listen first
                                                </Button>
                                            </>
                                        )}
                                    </div>
                                    {FEATURES.TTS_ENABLED && (
                                        <p className="mx-auto mt-4 max-w-sm text-xs leading-5 text-muted-foreground">
                                            Listen without seeing the text, then reveal it to read. This preview won&apos;t affect your progress.
                                        </p>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {/* Listening preview */}
                        {phase === "listening" && (
                            <motion.div
                                key="listening"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="flex min-h-[50vh] flex-col items-center justify-center text-center"
                            >
                                <div className={cn(SURFACE_CARD, "w-full max-w-md p-8")}>
                                    <div className="mx-auto grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
                                        <Headphones className="size-6" />
                                    </div>
                                    <h2 className="mt-5 text-2xl font-bold">Listen before you read</h2>
                                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
                                        Follow the sound and overall meaning.
                                    </p>

                                    <div className="mt-6 flex justify-center">
                                        <SequenceListeningControls
                                            segments={listenFirstPlayback}
                                            label="listening preview"
                                            onComplete={handleListenFirstComplete}
                                            telemetryContext={{
                                                surface: "reading_listen_first",
                                                sessionId: String(reading.id),
                                            }}
                                            positionDisplay="progress"
                                            showLabel
                                        />
                                    </div>

                                    <p className="mt-5 text-sm font-medium text-foreground">
                                        {listenFirstComplete
                                            ? "You’ve heard the whole reading."
                                            : "The text will stay hidden while you listen."}
                                    </p>
                                    <Button
                                        type="button"
                                        size="lg"
                                        className="mt-5 rounded-full px-8"
                                        onClick={handleRevealReading}
                                    >
                                        Show text
                                    </Button>
                                </div>
                            </motion.div>
                        )}

                        {/* Reading: Sentence Mode */}
                        {phase === 'reading' && mode === 'sentence' && (
                            <SentenceView
                                key="sentence"
                                current={getCurrentSentence()}
                                index={sentenceIndex}
                                total={totalSentences}
                                showTranslation={showTranslation}
                                onToggleTranslation={toggleTranslation}
                                onListenOnly={handleListenFirst}
                                onNext={goNextSentence}
                                onPrev={goPrevSentence}
                                playbackSegments={sentencePlayback}
                                playbackStartIndex={sentenceIndex * (showTranslation ? 2 : 1)}
                            />
                        )}

                        {/* Reading: Paragraph Mode */}
                        {phase === 'reading' && mode === 'paragraph' && (
                            <ParagraphView
                                key="paragraph"
                                current={getCurrentParagraph()}
                                index={paragraphIndex}
                                total={totalParagraphs}
                                showTranslation={showTranslation}
                                onToggleTranslation={toggleTranslation}
                                onListenOnly={handleListenFirst}
                                onNext={goNextParagraph}
                                onPrev={goPrevParagraph}
                                playbackSegments={sentencePlayback}
                                playbackStartIndex={paragraphSentenceStartIndex}
                            />
                        )}

                        {/* Reading: Article Mode */}
                        {phase === 'reading' && mode === 'article' && (
                            <div key="article" className="relative">
                                <div className="sticky top-2 z-10 -mx-2 mb-5 flex justify-end pointer-events-none">
                                    <div className="pointer-events-auto">
                                        <ReaderActions
                                            showTranslation={showTranslation}
                                            onToggleTranslation={toggleTranslation}
                                            onListenOnly={handleListenFirst}
                                        >
                                            {FEATURES.TTS_ENABLED && (
                                                <SequenceListeningControls
                                                    segments={sentencePlayback}
                                                    label="article"
                                                />
                                            )}
                                        </ReaderActions>
                                    </div>
                                </div>

                                <ArticleView
                                    paragraphs={reading.paragraphs}
                                    showTranslation={showTranslation}
                                    playbackSegments={sentencePlayback}
                                />

                                {/* Finish button for article mode */}
                                <div className="flex justify-center mt-8 mb-8">
                                    <Button onClick={handleFinish} size="lg" className="rounded-full px-8">
                                        Mark as Complete
                                    </Button>
                                </div>
                            </div>
                        )}

                        {/* End Screen */}
                        {phase === 'end' && (
                            <motion.div
                                key="end"
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="flex flex-col items-center justify-center min-h-[50vh] text-center"
                            >
                                <div className={cn(SURFACE_CARD, "w-full max-w-md p-8")}>
                                    <div className="mb-4 text-5xl">✓</div>
                                    <h2 className="text-2xl font-bold mb-2">Completed!</h2>
                                    <p className="text-muted-foreground mb-6">
                                        Great job reading &quot;{reading.title}&quot;
                                    </p>
                                    <div className="flex justify-center gap-2">
                                        {onDiscuss && <Button onClick={() => void discuss("reading_complete")} size="lg" className="rounded-full px-6"><MessageCircle className="size-4" /> Discuss with L2</Button>}
                                        <Button onClick={onClose} variant={onDiscuss ? "outline" : "default"} size="lg" className="rounded-full px-6">Done</Button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Text Selection Popover */}
            <AnimatePresence>
                {selection && (
                    <ReadingSelectionPopover
                        selectedText={selection.text}
                        contextSentence={selection.context}
                        position={selection.position}
                        onClose={clearSelection}
                        onAskAI={onDiscuss ? ({ text, context }) => void discuss("reading_selection", { text, context }) : undefined}
                    />
                )}
            </AnimatePresence>
        </ScreenOverlay>
    );
}

function ReaderActions({
    children,
    showTranslation,
    onToggleTranslation,
    countLabel,
    onListenOnly,
}: {
    children?: React.ReactNode;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    countLabel?: string;
    onListenOnly?: () => void;
}) {
    return (
        <div className={`${CONTROL_PILL} mx-auto flex items-center gap-1 p-1`}>
            {children}
            {FEATURES.TTS_ENABLED && onListenOnly && (
                <button
                    type="button"
                    onClick={onListenOnly}
                    className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-[color,background-color,transform] duration-[var(--duration-press)] hover:bg-muted hover:text-foreground active:scale-95 motion-reduce:active:scale-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                    title="Listen without text"
                    aria-label="Listen without text"
                >
                    <Headphones className="h-5 w-5" />
                </button>
            )}
            <button
                onClick={onToggleTranslation}
                className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full transition-[color,background-color,transform] active:scale-95 motion-reduce:active:scale-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    showTranslation
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                aria-pressed={showTranslation}
                aria-label="Show translation"
            >
                <Languages className="h-5 w-5" />
            </button>
            {countLabel && (
                <span className="hidden min-w-16 whitespace-nowrap px-3 text-center text-sm font-medium text-muted-foreground sm:inline">
                    {countLabel}
                </span>
            )}
        </div>
    );
}

// =============================================================================
// Sentence View
// =============================================================================

interface SentenceViewProps {
    current: { sentence: ReadingSentenceModel; paragraphIndex: number };
    index: number;
    total: number;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    onListenOnly: () => void;
    onNext: () => void;
    onPrev: () => void;
    playbackSegments: TTSSegment[];
    playbackStartIndex: number;
}

function SentenceView({
    current,
    index,
    total,
    showTranslation,
    onToggleTranslation,
    onListenOnly,
    onNext,
    onPrev,
    playbackSegments,
    playbackStartIndex,
}: SentenceViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex min-h-[50vh] w-full flex-col items-center justify-center"
        >
            <div className="mb-3 flex w-full max-w-lg justify-center">
                <ReaderActions
                    showTranslation={showTranslation}
                    onToggleTranslation={onToggleTranslation}
                    onListenOnly={onListenOnly}
                    countLabel={`${index + 1} / ${total}`}
                >
                    {FEATURES.TTS_ENABLED && (
                        <SequenceListeningControls
                            segments={playbackSegments}
                            label="sentence"
                            startIndex={playbackStartIndex}
                        />
                    )}
                </ReaderActions>
            </div>

            <div className="grid w-full items-center gap-4 md:grid-cols-[3rem_minmax(0,32rem)_3rem]">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="hidden size-12 rounded-full md:inline-flex"
                    aria-label="Previous sentence"
                >
                    <ChevronLeft className="size-6" />
                </Button>
                <div className={cn(SURFACE_CARD, "w-full p-8")}>
                <p
                    className="text-2xl font-medium text-center leading-relaxed select-text cursor-text"
                >
                    {current.sentence.text}
                </p>

                <AnimatePresence>
                    {showTranslation && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="border-t border-dashed border-border/50 mt-6 pt-6">
                                <p lang="en" className="text-lg text-muted-foreground text-center italic">
                                    {current.sentence.translation}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
                </div>
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    className="hidden size-12 rounded-full md:inline-flex"
                    aria-label="Next sentence"
                >
                    <ChevronRight className="size-6" />
                </Button>
            </div>

            <div className="mt-5 mb-8 grid w-full max-w-xs grid-cols-[auto_1fr_auto] items-center gap-3 md:hidden">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    aria-label="Previous sentence"
                    disabled={index === 0}
                    className="size-12 rounded-full"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <span className="text-center text-sm font-medium tabular-nums text-muted-foreground">{index + 1} / {total}</span>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    aria-label="Next sentence"
                    className="size-12 rounded-full"
                >
                    <ChevronRight className="w-6 h-6" />
                </Button>
            </div>
        </motion.div>
    );
}

// =============================================================================
// Paragraph View
// =============================================================================

interface ParagraphViewProps {
    current: ReadingParagraph;
    index: number;
    total: number;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    onListenOnly: () => void;
    onNext: () => void;
    onPrev: () => void;
    playbackSegments: TTSSegment[];
    playbackStartIndex: number;
}

function ParagraphView({
    current,
    index,
    total,
    showTranslation,
    onToggleTranslation,
    onListenOnly,
    onNext,
    onPrev,
    playbackSegments,
    playbackStartIndex,
}: ParagraphViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex min-h-[50vh] w-full flex-col items-center justify-center"
        >
            <div className="mb-3 flex w-full max-w-lg justify-center">
                <ReaderActions
                    showTranslation={showTranslation}
                    onToggleTranslation={onToggleTranslation}
                    onListenOnly={onListenOnly}
                    countLabel={`${index + 1} / ${total}`}
                >
                    {FEATURES.TTS_ENABLED && (
                        <SequenceListeningControls
                            segments={playbackSegments}
                            label="paragraph"
                            startIndex={playbackStartIndex}
                        />
                    )}
                </ReaderActions>
            </div>

            <div className="grid w-full items-center gap-4 md:grid-cols-[3rem_minmax(0,32rem)_3rem]">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="hidden size-12 rounded-full md:inline-flex"
                    aria-label="Previous paragraph"
                >
                    <ChevronLeft className="size-6" />
                </Button>
                <div className={cn(SURFACE_CARD, "w-full p-8")}>
                <SentencePlaybackText
                    segments={playbackSegments}
                    visibleSegmentIds={current.sentences.map((sentence, sentenceIndex) => (
                        sentenceSegmentId(index, sentenceIndex)
                    ))}
                >
                    <p className="text-lg leading-relaxed select-text cursor-text">
                        {current.sentences.map((sentence) => sentence.text).join(" ")}
                    </p>
                </SentencePlaybackText>

                <AnimatePresence>
                    {showTranslation && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="border-t border-dashed border-border/50 mt-6 pt-6">
                                <p lang="en" className="text-muted-foreground italic">
                                    {current.translation}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
                </div>
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    className="hidden size-12 rounded-full md:inline-flex"
                    aria-label="Next paragraph"
                >
                    <ChevronRight className="size-6" />
                </Button>
            </div>

            <div className="mt-5 mb-8 grid w-full max-w-xs grid-cols-[auto_1fr_auto] items-center gap-3 md:hidden">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    aria-label="Previous paragraph"
                    disabled={index === 0}
                    className="size-12 rounded-full"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <span className="text-center text-sm font-medium tabular-nums text-muted-foreground">{index + 1} / {total}</span>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    aria-label="Next paragraph"
                    className="size-12 rounded-full"
                >
                    <ChevronRight className="w-6 h-6" />
                </Button>
            </div>
        </motion.div>
    );
}

// =============================================================================
// Article View
// =============================================================================

interface ArticleViewProps {
    paragraphs: ReadingParagraph[];
    showTranslation: boolean;
    playbackSegments: TTSSegment[];
}

function ArticleView({ paragraphs, showTranslation, playbackSegments }: ArticleViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="prose prose-lg dark:prose-invert max-w-none relative"
        >
            <SentencePlaybackText
                segments={playbackSegments}
                className="space-y-7"
            >
                {paragraphs.map((p, idx) => (
                    <div key={idx}>
                        <p className="relative m-0 cursor-text select-text text-lg leading-relaxed">
                            {p.sentences.map((sentence) => sentence.text).join(" ")}
                        </p>

                        <AnimatePresence initial={false}>
                            {showTranslation && (
                                <motion.div
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.18, ease: MOTION_EASE_OUT }}
                                    className="mt-8 border-l-2 border-primary/20 pl-4 sm:mt-10"
                                >
                                    <p lang="en" className="m-0 text-[0.95rem] leading-relaxed text-muted-foreground">
                                        {p.translation}
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ))}
            </SentencePlaybackText>
        </motion.div>
    );
}
