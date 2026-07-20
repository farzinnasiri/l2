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
    Volume2,
    VolumeX,
    Loader2,
    ExternalLink,
    MessageCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Reading, ReadingMode, ReadingParagraph, ReadingSentence as ReadingSentenceModel } from "@/domains/reading/model";
import { Speed } from "@/platform/audio/model";
import { READING_CONFIG } from "@/domains/reading/config";
import { Button } from "@/components/ui/button";
import { ReadingSelectionPopover } from "@/domains/reading/ui/selection-popover";
import { TTSSegment, useTTS } from "@/platform/audio/tts-context";
import { FEATURES } from "@/constants/features";
import type { Id } from "../../../../convex/_generated/dataModel";
import { APP_HEADER, CONTROL_PILL, ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import {
    paragraphPlaybackSegments,
    sentencePlaybackSegments,
    sentenceSegmentId,
} from "@/domains/reading/playback";
import { useReaderSession } from "./use-reader-session";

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

const PLAYBACK_SPEEDS: Array<{ value: Speed; label: string }> = [
    { value: Speed.Slow, label: "Slow" },
    { value: Speed.Normal, label: "Normal" },
    { value: Speed.Fast, label: "Fast" },
];

const PLAYBACK_SPEED_SHORT_LABELS: Record<Speed, string> = {
    [Speed.Slow]: "0.8×",
    [Speed.Normal]: "1×",
    [Speed.Fast]: "1.2×",
};

function getSentenceSegmentId(paragraphIndex: number, sentenceIndex: number): string {
    return sentenceSegmentId(paragraphIndex, sentenceIndex);
}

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
        handleStart,
        mode,
        paragraphIndex,
        phase,
        progress,
        readTimeMinutes,
        selection,
        sentenceIndex,
        setMode,
        setShowTranslation,
        showTranslation,
        totalParagraphs,
        totalSentences,
    } = useReaderSession({
        reading: reading,
        learningActivityId,
        onUnreadStateChange,
        onDiscuss,
    });

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-background flex flex-col"
        >
            {/* Header */}
            <div className={`sticky top-0 z-10 ${APP_HEADER}`}>
                <div className="max-w-2xl mx-auto px-4 py-3">
                    <div className="flex items-center justify-between">
                        <button
                            onClick={onClose}
                            className="flex min-w-0 items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
                        >
                            <ArrowLeft className="w-5 h-5" />
                            <span className="text-sm font-medium truncate max-w-[200px]">
                                {reading.title}
                            </span>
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
                                className={cn(
                                    ICON_BUTTON,
                                    reading.isBookmarked
                                        ? "text-amber-500 bg-amber-500/10"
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
                            {progress}% complete
                        </p>
                    </div>

                    {/* Mode selector */}
                    <div className={`${CONTROL_PILL} mx-auto mt-6 flex w-fit gap-1`}>
                        {READING_CONFIG.readingModes.map((m) => {
                            const Icon = MODE_ICONS[m];
                            const isActive = mode === m;

                            return (
                                <button
                                    key={m}
                                    onClick={() => setMode(m)}
                                    className={cn(
                                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all",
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
                </div>
            </div>

            {/* Content - scrollable for all modes */}
            <div
                ref={contentRef}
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
                                                mode === 'paragraph' ? `${totalParagraphs} paragraphs` :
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
                                    <Button onClick={handleStart} size="lg" className="rounded-full px-8">
                                        Start Reading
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
                                onToggleTranslation={() => setShowTranslation(!showTranslation)}
                                onNext={goNextSentence}
                                onPrev={goPrevSentence}
                                playbackSegments={sentencePlaybackSegments(reading.paragraphs, showTranslation)}
                                playbackStartIndex={sentenceIndex * (showTranslation ? 2 : 1)}
                                onPlaybackComplete={handleFinish}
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
                                onToggleTranslation={() => setShowTranslation(!showTranslation)}
                                onNext={goNextParagraph}
                                onPrev={goPrevParagraph}
                                playbackSegments={paragraphPlaybackSegments(reading.paragraphs, showTranslation)}
                                playbackStartIndex={paragraphIndex * (showTranslation ? 2 : 1)}
                                onPlaybackComplete={handleFinish}
                            />
                        )}

                        {/* Reading: Article Mode */}
                        {phase === 'reading' && mode === 'article' && (
                            <div key="article" className="relative">
                                <ArticleView
                                    paragraphs={reading.paragraphs}
                                    showTranslation={showTranslation}
                                />

                                {/* Action buttons - positioned at bottom right of content */}
                                <div className="mt-6 flex justify-end">
                                    <ReaderActions
                                        showTranslation={showTranslation}
                                        onToggleTranslation={() => setShowTranslation(!showTranslation)}
                                    >
                                    {FEATURES.TTS_ENABLED && (
                                        <SequenceListeningControls
            segments={sentencePlaybackSegments(reading.paragraphs, showTranslation)}
                                            label="article"
                                            onComplete={handleFinish}
                                        />
                                    )}
                                    </ReaderActions>
                                </div>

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
                        showAskAI={Boolean(onDiscuss)}
                    />
                )}
            </AnimatePresence>
        </motion.div>
    );
}

// =============================================================================
// Listening Controls
// =============================================================================

function SequenceListeningControls({
    segments,
    label,
    startIndex = 0,
    onComplete,
}: {
    segments: TTSSegment[];
    label: string;
    startIndex?: number;
    onComplete?: () => void;
}) {
    const {
        playSequence,
        stop,
        speed,
        isPlaying,
        isLoading,
        currentSpeed,
        activeSegmentId,
        sequenceIndex,
        sequenceTotal,
    } = useTTS();

    const segmentIds = new Set(segments.map(segment => segment.id));
    const isActive = activeSegmentId !== null && segmentIds.has(activeSegmentId);
    const isThisPlaying = isPlaying && isActive;
    const isThisLoading = isLoading && isActive;
    const selectedSpeed = isActive ? currentSpeed ?? speed : speed;
    const currentIndex = isActive && sequenceIndex !== null ? sequenceIndex : 0;
    const total = isActive && sequenceTotal !== null ? sequenceTotal : segments.length;

    const start = () => {
        if (isThisPlaying) {
            stop();
            return;
        }
        if (isThisLoading) return;
        void playSequence(segments, {
            speedOverride: selectedSpeed,
            startIndex: isActive ? currentIndex : startIndex,
            onComplete,
        });
    };

    const playAtSpeed = (nextSpeed: Speed) => {
        void playSequence(segments, {
            speedOverride: nextSpeed,
            startIndex: isActive ? currentIndex : 0,
            onComplete,
        });
    };

    const selectedSpeedIndex = PLAYBACK_SPEEDS.findIndex((option) => option.value === selectedSpeed);
    const nextSpeed = PLAYBACK_SPEEDS[(selectedSpeedIndex + 1) % PLAYBACK_SPEEDS.length].value;

    return (
        <div className="flex min-w-0 items-center gap-1">
            <button
                onClick={start}
                className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    (isThisPlaying || isThisLoading)
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                title={isThisPlaying ? "Stop playback" : `Play ${label}`}
                aria-label={isThisPlaying ? `Stop ${label} audio` : `Play ${label} audio`}
            >
                {isThisLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                ) : isThisPlaying ? (
                    <VolumeX className="w-5 h-5" />
                ) : (
                    <Volume2 className="w-5 h-5" />
                )}
            </button>

            <AnimatePresence>
                {isActive && (
                    <motion.div
                        initial={{ opacity: 0, width: 0, x: -4 }}
                        animate={{ opacity: 1, width: "auto", x: 0 }}
                        exit={{ opacity: 0, width: 0, x: -4 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="flex min-w-0 items-center gap-1 overflow-hidden whitespace-nowrap"
                    >
                        <span className="px-1.5 text-xs font-semibold tabular-nums text-muted-foreground" aria-label={`Sentence ${Math.min(currentIndex + 1, total)} of ${total}`}>
                            {Math.min(currentIndex + 1, total)}/{total}
                        </span>
                        <button
                            type="button"
                            onClick={() => playAtSpeed(nextSpeed)}
                            className="h-9 min-w-11 rounded-full px-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                            title={`Playback speed: ${PLAYBACK_SPEEDS[selectedSpeedIndex].label}. Tap to change.`}
                            aria-label={`Playback speed ${PLAYBACK_SPEEDS[selectedSpeedIndex].label}. Tap to change.`}
                        >
                            {PLAYBACK_SPEED_SHORT_LABELS[selectedSpeed]}
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function ReaderActions({
    children,
    showTranslation,
    onToggleTranslation,
    countLabel,
}: {
    children?: React.ReactNode;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    countLabel?: string;
}) {
    return (
        <div className={`${CONTROL_PILL} mx-auto flex items-center gap-1 p-1`}>
            {children}
            <button
                onClick={onToggleTranslation}
                className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-full transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    showTranslation
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
                title="Toggle translation"
            >
                <Languages className="h-5 w-5" />
            </button>
            {countLabel && (
                <span className="hidden px-3 text-sm font-medium text-muted-foreground sm:inline">
                    {countLabel}
                </span>
            )}
        </div>
    );
}

function ReadingSentence({ text, isActive }: { text: string; isActive: boolean }) {
    return (
        <span
            className={cn(
                "rounded-md px-1 py-0.5 transition-colors duration-200",
                isActive && "bg-primary/10 text-foreground ring-1 ring-primary/20"
            )}
        >
            {text}{" "}
        </span>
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
    onNext: () => void;
    onPrev: () => void;
    playbackSegments: TTSSegment[];
    playbackStartIndex: number;
    onPlaybackComplete: () => void;
}

function SentenceView({
    current,
    index,
    total,
    showTranslation,
    onToggleTranslation,
    onNext,
    onPrev,
    playbackSegments,
    playbackStartIndex,
    onPlaybackComplete,
}: SentenceViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col items-center justify-center min-h-[50vh]"
        >
            <div className={cn(SURFACE_CARD, "w-full max-w-lg p-8")}>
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
                                <p className="text-lg text-muted-foreground text-center italic">
                                    {current.sentence.translation}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Navigation */}
            <div className="mt-6 mb-8 grid w-full max-w-md grid-cols-[auto_1fr_auto] items-center gap-3">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="size-12 rounded-full"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <ReaderActions
                    showTranslation={showTranslation}
                    onToggleTranslation={onToggleTranslation}
                    countLabel={`${index + 1} / ${total}`}
                >
                    {FEATURES.TTS_ENABLED && (
                        <SequenceListeningControls
                            segments={playbackSegments}
                            label="sentence"
                            startIndex={playbackStartIndex}
                            onComplete={onPlaybackComplete}
                        />
                    )}
                </ReaderActions>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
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
    onNext: () => void;
    onPrev: () => void;
    playbackSegments: TTSSegment[];
    playbackStartIndex: number;
    onPlaybackComplete: () => void;
}

function ParagraphView({
    current,
    index,
    total,
    showTranslation,
    onToggleTranslation,
    onNext,
    onPrev,
    playbackSegments,
    playbackStartIndex,
    onPlaybackComplete,
}: ParagraphViewProps) {
    const { activeSegmentId } = useTTS();
    const isParagraphAudioActive = activeSegmentId?.startsWith(`p-${index}-paragraph`) ?? false;

    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col items-center justify-center min-h-[50vh]"
        >
            <div className={cn(SURFACE_CARD, "w-full max-w-lg p-8")}>
                <p
                    className="text-lg leading-relaxed select-text cursor-text"
                >
                    {current.sentences.map((sentence, sentenceIndex) => (
                        <ReadingSentence
                            key={sentenceIndex}
                            text={sentence.text}
                            isActive={isParagraphAudioActive || activeSegmentId === getSentenceSegmentId(index, sentenceIndex)}
                        />
                    ))}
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
                                <p className="text-muted-foreground italic">
                                    {current.translation}
                                </p>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Navigation */}
            <div className="mt-6 mb-8 grid w-full max-w-md grid-cols-[auto_1fr_auto] items-center gap-3">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="size-12 rounded-full"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <ReaderActions
                    showTranslation={showTranslation}
                    onToggleTranslation={onToggleTranslation}
                    countLabel={`${index + 1} / ${total}`}
                >
                    {FEATURES.TTS_ENABLED && (
                        <SequenceListeningControls
                            segments={playbackSegments}
                            label="paragraph"
                            startIndex={playbackStartIndex}
                            onComplete={onPlaybackComplete}
                        />
                    )}
                </ReaderActions>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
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
}

function ArticleView({ paragraphs, showTranslation }: ArticleViewProps) {
    const { activeSegmentId } = useTTS();

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="prose prose-lg dark:prose-invert max-w-none relative"
        >
            <div className="space-y-7">
                {paragraphs.map((p, idx) => (
                    <div key={idx}>
                        <p className="m-0 cursor-text select-text text-lg leading-relaxed">
                            {p.sentences.map((sentence, sentenceIndex) => (
                                <ReadingSentence
                                    key={sentenceIndex}
                                    text={sentence.text}
                                    isActive={activeSegmentId === getSentenceSegmentId(idx, sentenceIndex)}
                                />
                            ))}
                        </p>

                        <AnimatePresence initial={false}>
                            {showTranslation && (
                                <motion.div
                                    initial={{ opacity: 0, y: -4 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -4 }}
                                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                    className="mt-8 border-l-2 border-primary/20 pl-4 sm:mt-10"
                                >
                                    <p className="m-0 text-[0.95rem] leading-relaxed text-muted-foreground">
                                        {p.translation}
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                ))}
            </div>
        </motion.div>
    );
}
