"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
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
    ExternalLink
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ContentItem, ReadingMode, ContentParagraph, ContentSentence } from "@/types/content";
import { Speed } from "@/types";
import { FEED_CONFIG } from "@/constants/feed";
import { useAuth } from "@/components/auth-context";
import { Button } from "@/components/ui/button";
import { TextSelectionPopover } from "@/components/digest/text-selection-popover";
import { createWideEvent } from "@/lib/wide-events";
import { TTSSegment, useTTS } from "@/components/tts-context";
import { FEATURES } from "@/constants/features";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Id } from "../../../convex/_generated/dataModel";
import { APP_HEADER, CONTROL_PILL, ICON_BUTTON, SURFACE_CARD } from "@/constants/ui";
import { useSoundEffects } from "@/components/sound-effects-provider";

// Text selection state
interface TextSelection {
    text: string;
    context: string;
    position: { x: number; y: number };
}

// Max words that can be selected
const MAX_SELECTION_WORDS = 5;

/**
 * Extract context: 5 words before and 5 words after the selection,
 * but strictly bounded by the current sentence.
 */
function extractSentenceContext(fullText: string, selectionStart: number, selectionLength: number): string {
    const selectionEnd = selectionStart + selectionLength;
    const NUM_WORDS_CONTEXT = 5;

    // 1. Find the sentence boundaries first
    const sentenceEnders = /[.!?;]/;

    // Find sentence start
    let sentenceStart = 0;
    for (let i = selectionStart - 1; i >= 0; i--) {
        const char = fullText[i];
        if (sentenceEnders.test(char)) {
            // Found a sentence ender, look for start of next sentence
            sentenceStart = i + 1;
            while (sentenceStart < selectionStart && /\s/.test(fullText[sentenceStart])) {
                sentenceStart++;
            }
            break;
        }
    }

    // Find sentence end
    let sentenceEnd = fullText.length;
    for (let i = selectionEnd; i < fullText.length; i++) {
        const char = fullText[i];
        if (sentenceEnders.test(char)) {
            sentenceEnd = i + 1;
            break;
        }
    }

    // Get the full sentence for processing
    const sentenceRaw = fullText.slice(sentenceStart, sentenceEnd);
    // Calculate selection relative to this new sentence string
    const relStart = selectionStart - sentenceStart;
    const relEnd = relStart + selectionLength;

    // 2. Grab words surrounding the selection within this sentence
    const beforePart = sentenceRaw.slice(0, relStart);
    const selectedPart = sentenceRaw.slice(relStart, relEnd);
    const afterPart = sentenceRaw.slice(relEnd);

    // Get last N words from beforePart
    // We match non-whitespace sequences
    const beforeWords = beforePart.match(/\S+/g) || [];
    const contextBefore = beforeWords.slice(-NUM_WORDS_CONTEXT).join(" ");

    // Get first N words from afterPart
    const afterWords = afterPart.match(/\S+/g) || [];
    const contextAfter = afterWords.slice(0, NUM_WORDS_CONTEXT).join(" ");

    // Reconstruct with ellipses if needed
    const hasMoreBefore = beforeWords.length > NUM_WORDS_CONTEXT;
    const hasMoreAfter = afterWords.length > NUM_WORDS_CONTEXT;

    let result = "";
    if (hasMoreBefore) result += "...";
    result += contextBefore ? (hasMoreBefore ? " " : "") + contextBefore + " " : "";

    // Append the selected word(s)
    result += selectedPart.trim();

    result += contextAfter ? " " + contextAfter : "";
    if (hasMoreAfter) result += "...";

    return result.trim();
}

interface ContentReaderProps {
    item: ContentItem;
    onClose: () => void;
    onUpdate: () => void;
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

function getSentenceSegmentId(paragraphIndex: number, sentenceIndex: number): string {
    return `p-${paragraphIndex}-s-${sentenceIndex}`;
}

function getParagraphSegments(paragraph: ContentParagraph, paragraphIndex: number): TTSSegment[] {
    return paragraph.sentences.map((sentence, sentenceIndex) => ({
        id: getSentenceSegmentId(paragraphIndex, sentenceIndex),
        text: sentence.text,
    }));
}

function getArticleSegments(paragraphs: ContentParagraph[]): TTSSegment[] {
    return paragraphs.flatMap((paragraph, paragraphIndex) =>
        getParagraphSegments(paragraph, paragraphIndex)
    );
}

export function ContentReader({ item, onClose, onUpdate }: ContentReaderProps) {
    const { user } = useAuth();
    const { stop: stopTTS } = useTTS();
    const updateReadProgress = useMutation(api.digest.updateProgress);
    const toggleBookmark = useMutation(api.digest.toggleBookmark);
    const { playSound } = useSoundEffects();

    // Stop TTS when component unmounts (user navigates away)
    useEffect(() => {
        return () => {
            stopTTS();
        };
    }, [stopTTS]);

    // Reading phase: start -> reading -> end
    type ReadingPhase = 'start' | 'reading' | 'end';
    const [phase, setPhase] = useState<ReadingPhase>('start');

    // State
    const [mode, setMode] = useState<ReadingMode>(FEED_CONFIG.defaultReadingMode);
    const [showTranslation, setShowTranslation] = useState(false);
    const [sentenceIndex, setSentenceIndex] = useState(0);
    const [paragraphIndex, setParagraphIndex] = useState(0);

    // Text selection state for term lookup
    const [selection, setSelection] = useState<TextSelection | null>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    // Handle text selection from any view
    const handleTextSelect = useCallback((sel: TextSelection) => {
        setSelection(sel);
    }, []);

    const clearSelection = useCallback(() => {
        setSelection(null);
        // Also clear browser selection
        window.getSelection()?.removeAllRanges();
    }, []);

    // Document-level selection listener for mobile compatibility
    useEffect(() => {
        let timeoutId: NodeJS.Timeout;

        const handleSelectionChange = () => {
            // Debounce to wait for selection to complete
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                const sel = window.getSelection();
                if (!sel || sel.isCollapsed) return;

                const text = sel.toString().trim();
                if (!text) return;

                // Check if selection is within our content
                if (!contentRef.current) return;
                const range = sel.getRangeAt(0);
                if (!contentRef.current.contains(range.commonAncestorContainer)) return;

                // Check word count (max 5 words)
                const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;
                if (wordCount > MAX_SELECTION_WORDS) return;

                // Extract smart context (sentence containing the selection)
                let contextElement = range.commonAncestorContainer as HTMLElement;
                while (contextElement && contextElement.tagName !== 'P') {
                    contextElement = contextElement.parentElement as HTMLElement;
                }
                const fullText = contextElement?.textContent || text;

                // Find position of selected text in the full content
                const selectionStart = fullText.indexOf(text);
                if (selectionStart === -1) {
                    // Fallback to just the selected text if not found
                    setSelection({
                        text,
                        context: text,
                        position: {
                            x: range.getBoundingClientRect().left + range.getBoundingClientRect().width / 2,
                            y: range.getBoundingClientRect().top
                        }
                    });
                    return;
                }

                // Extract the sentence containing the selection
                const context = extractSentenceContext(fullText, selectionStart, text.length);

                // Get selection position
                const rect = range.getBoundingClientRect();

                setSelection({
                    text,
                    context,
                    position: {
                        x: rect.left + rect.width / 2,
                        y: rect.top
                    }
                });

                // Don't clear selection here - let popover close handle it
                // This allows mobile users to adjust selection with handles
            }, 400); // Wait 400ms for selection to stabilize (better for multi-word)
        };

        document.addEventListener('selectionchange', handleSelectionChange);
        return () => {
            document.removeEventListener('selectionchange', handleSelectionChange);
            clearTimeout(timeoutId);
        };
    }, []);

    // Flatten sentences for sentence mode navigation
    const allSentences: { sentence: ContentSentence; paragraphIndex: number }[] = [];
    item.paragraphs.forEach((p, pIdx) => {
        p.sentences.forEach((s) => {
            allSentences.push({ sentence: s, paragraphIndex: pIdx });
        });
    });

    const totalSentences = allSentences.length;
    const totalParagraphs = item.paragraphs.length;

    // Calculate progress based on mode
    // Progress = 0% at start, increases as you complete items
    // On item 1 of 10 = 0%, on item 2 = 10%, ..., completed = 100%
    const calculateProgress = (): number => {
        if (phase === 'start') return 0;
        if (phase === 'end') return 100;

        switch (mode) {
            case 'sentence':
                // sentenceIndex 0 = 0%, sentenceIndex 1 = 10% (for 10 sentences)
                return Math.round((sentenceIndex / totalSentences) * 100);
            case 'paragraph':
                // paragraphIndex 0 = 0%, paragraphIndex 1 = 50% (for 2 paragraphs)
                return Math.round((paragraphIndex / totalParagraphs) * 100);
            case 'article':
                // Article has no incremental progress, stays at 0 until finished
                return 0;
            default:
                return 0;
        }
    };

    const progress = calculateProgress();

    // Save progress on change
    useEffect(() => {
        if (!user?.uid) return;
        if (phase === 'start') return; // Don't save on start screen

        const saveProgress = async () => {
            const currentProgress = calculateProgress();
            const currentIdx = mode === 'sentence' ? sentenceIndex : paragraphIndex;
            await updateReadProgress({
                id: item.id as Id<"digestItems">,
                progress: currentProgress,
                currentSentenceIndex: currentIdx,
            });
            onUpdate();
        };

        const debounce = setTimeout(saveProgress, 500);
        return () => clearTimeout(debounce);
    }, [sentenceIndex, paragraphIndex, phase, mode, user?.uid, item.id]);

    // Handle bookmark
    const handleBookmark = async () => {
        if (!user?.uid) return;
        await toggleBookmark({ id: item.id as Id<"digestItems"> });
        playSound(item.isBookmarked ? "ui.tap" : "term.saved");
        onUpdate();
    };

    // Start reading
    const handleStart = () => {
        playSound("ui.tap");
        // Log content read start event
        createWideEvent('content_read_start')
            .setUser(user?.uid || 'anonymous')
            .set('content.id', item.id)
            .set('content.title', item.title)
            .set('content.topic', item.topic)
            .set('content.medium', item.medium || 'unknown')
            .set('content.word_count', item.wordCount)
            .set('content.sentences_count', totalSentences)
            .set('content.paragraphs_count', totalParagraphs)
            .set('reading.mode', mode)
            .set('reading.estimated_time_seconds', item.estimatedReadTime)
            .success()
            .emit();

        setPhase('reading');
    };

    // Mark as completed
    const handleFinish = async () => {
        playSound("session.complete");
        // Log content read complete event
        createWideEvent('content_read_complete')
            .setUser(user?.uid || 'anonymous')
            .set('content.id', item.id)
            .set('content.title', item.title)
            .set('content.medium', item.medium || 'unknown')
            .set('reading.mode', mode)
            .set('reading.final_progress', 100)
            .success()
            .emit();

        setPhase('end');
        if (user?.uid) {
            await updateReadProgress({
                id: item.id as Id<"digestItems">,
                progress: 100,
                currentSentenceIndex: 0,
            });
            onUpdate();
        }
    };

    // Navigation for sentence mode
    const goNextSentence = () => {
        if (sentenceIndex < totalSentences - 1) {
            setSentenceIndex(sentenceIndex + 1);
        } else {
            // At last sentence, go to end
            handleFinish();
        }
    };

    const goPrevSentence = () => {
        if (sentenceIndex > 0) {
            setSentenceIndex(sentenceIndex - 1);
        }
    };

    // Navigation for paragraph mode
    const goNextParagraph = () => {
        if (paragraphIndex < totalParagraphs - 1) {
            setParagraphIndex(paragraphIndex + 1);
        } else {
            // At last paragraph, go to end
            handleFinish();
        }
    };

    const goPrevParagraph = () => {
        if (paragraphIndex > 0) {
            setParagraphIndex(paragraphIndex - 1);
        }
    };

    // Current content based on mode
    const getCurrentSentence = () => allSentences[sentenceIndex];
    const getCurrentParagraph = () => item.paragraphs[paragraphIndex];

    // Format read time
    const readTimeMinutes = Math.max(1, Math.ceil(item.estimatedReadTime / 60));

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
                                {item.title}
                            </span>
                        </button>

                        <div className="flex items-center gap-2">
                            {/* Bookmark */}
                            <button
                                onClick={handleBookmark}
                                className={cn(
                                    ICON_BUTTON,
                                    item.isBookmarked
                                        ? "text-amber-500 bg-amber-500/10"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                            >
                                {item.isBookmarked ? (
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
                        {FEED_CONFIG.readingModes.map((m) => {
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
                                    <h2 className="text-2xl font-bold mb-2">{item.title}</h2>
                                    {/* Hook - English primer */}
                                    {item.hook && (
                                        <p className="text-sm text-muted-foreground/90 mb-3">
                                            💡 {item.hook}
                                        </p>
                                    )}
                                    <p className="text-muted-foreground mb-4">{item.topic}</p>
                                    <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground mb-6">
                                        <span>{readTimeMinutes} min read</span>
                                        <span>•</span>
                                        <span>
                                            {mode === 'sentence' ? `${totalSentences} sentences` :
                                                mode === 'paragraph' ? `${totalParagraphs} paragraphs` :
                                                    'Full article'}
                                        </span>
                                    </div>
                                    {item.sources && item.sources.length > 0 && (
                                        <div className="mb-6 rounded-xl border bg-secondary/20 p-3 text-left">
                                            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                                Sources
                                            </div>
                                            <div className="space-y-2">
                                                {item.sources.map((source) => (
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
                            />
                        )}

                        {/* Reading: Article Mode */}
                        {phase === 'reading' && mode === 'article' && (
                            <div key="article" className="relative">
                                <ArticleView
                                    paragraphs={item.paragraphs}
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
                                            segments={getArticleSegments(item.paragraphs)}
                                            label="article"
                                            variant="floating"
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
                                        Great job reading &quot;{item.title}&quot;
                                    </p>
                                    <Button onClick={onClose} size="lg" className="rounded-full px-8">
                                        Done
                                    </Button>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Text Selection Popover */}
            <AnimatePresence>
                {selection && (
                    <TextSelectionPopover
                        selectedText={selection.text}
                        contextSentence={selection.context}
                        position={selection.position}
                        onClose={clearSelection}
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
    variant = "inline",
}: {
    segments: TTSSegment[];
    label: string;
    variant?: "inline" | "floating";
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
            startIndex: isActive ? currentIndex : 0,
        });
    };

    const playAtSpeed = (nextSpeed: Speed) => {
        void playSequence(segments, {
            speedOverride: nextSpeed,
            startIndex: isActive ? currentIndex : 0,
        });
    };

    if (variant === "inline") {
        return (
            <div
                className={cn(
                    "flex items-center justify-end gap-1 rounded-full p-1 transition-colors",
                    isActive ? "bg-background/95 shadow-sm ring-1 ring-border" : "ring-1 ring-transparent"
                )}
            >
                <AnimatePresence>
                    {isActive && (
                        <motion.div
                            initial={{ opacity: 0, width: 0, x: 8 }}
                            animate={{ opacity: 1, width: "auto", x: 0 }}
                            exit={{ opacity: 0, width: 0, x: 8 }}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                            className="origin-right overflow-hidden"
                        >
                            <div className="flex items-center gap-1 whitespace-nowrap">
                                {PLAYBACK_SPEEDS.map((option) => (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => playAtSpeed(option.value)}
                                        className={cn(
                                            "h-9 min-w-14 rounded-full px-3 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:min-w-16",
                                            selectedSpeed === option.value
                                                ? "bg-primary text-primary-foreground"
                                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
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
                    onClick={start}
                    className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full transition-all active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                        (isThisPlaying || isThisLoading)
                            ? "bg-primary/10 text-primary"
                            : "text-muted-foreground hover:text-foreground active:bg-muted"
                    )}
                    title={isThisPlaying ? "Stop audio" : `Play ${label}`}
                >
                    {isThisLoading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                    ) : isThisPlaying ? (
                        <VolumeX className="h-5 w-5" />
                    ) : (
                        <Volume2 className="h-5 w-5" />
                    )}
                </button>
            </div>
        );
    }

    return (
        <>
            <button
                onClick={start}
                className={cn(
                    "p-3 rounded-full transition-all shadow-lg active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    (isThisPlaying || isThisLoading)
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:text-foreground bg-card active:bg-muted border border-border"
                )}
                title={isThisPlaying ? "Stop playback" : `Play ${label}`}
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
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 16 }}
                        className="fixed inset-x-4 bottom-24 z-[220] mx-auto flex max-w-md items-center gap-2 rounded-full border bg-background/95 p-2 shadow-2xl backdrop-blur supports-[backdrop-filter]:bg-background/80"
                    >
                        <button
                            type="button"
                            onClick={start}
                            className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-colors active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                            aria-label={isThisPlaying ? "Stop article audio" : "Play article audio"}
                        >
                            {isThisLoading ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                            ) : isThisPlaying ? (
                                <VolumeX className="h-5 w-5" />
                            ) : (
                                <Volume2 className="h-5 w-5" />
                            )}
                        </button>
                        <div className="min-w-0 flex-1 px-1">
                            <div className="truncate text-xs font-semibold">Playing {label}</div>
                            <div className="text-[10px] text-muted-foreground">
                                Sentence {Math.min(currentIndex + 1, total)} / {total}
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                            {PLAYBACK_SPEEDS.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    onClick={() => playAtSpeed(option.value)}
                                    className={cn(
                                        "h-8 rounded-full px-2.5 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                                        selectedSpeed === option.value
                                            ? "bg-primary text-primary-foreground"
                                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                    )}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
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
    current: { sentence: ContentSentence; paragraphIndex: number };
    index: number;
    total: number;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    onNext: () => void;
    onPrev: () => void;
}

function SentenceView({ current, index, total, showTranslation, onToggleTranslation, onNext, onPrev }: SentenceViewProps) {
    const segments = [{
        id: getSentenceSegmentId(current.paragraphIndex, current.sentence.index),
        text: current.sentence.text,
    }];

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
                        <SequenceListeningControls segments={segments} label="sentence" variant="floating" />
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
    current: ContentParagraph;
    index: number;
    total: number;
    showTranslation: boolean;
    onToggleTranslation: () => void;
    onNext: () => void;
    onPrev: () => void;
}

function ParagraphView({ current, index, total, showTranslation, onToggleTranslation, onNext, onPrev }: ParagraphViewProps) {
    const { activeSegmentId } = useTTS();
    const segments = getParagraphSegments(current, index);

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
                            isActive={activeSegmentId === getSentenceSegmentId(index, sentenceIndex)}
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
                        <SequenceListeningControls segments={segments} label="paragraph" variant="floating" />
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
    paragraphs: ContentParagraph[];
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
            <div className="space-y-6">
                {paragraphs.map((p, idx) => (
                    <p
                        key={idx}
                        className="text-lg leading-relaxed select-text cursor-text"
                    >
                        {p.sentences.map((sentence, sentenceIndex) => (
                            <ReadingSentence
                                key={sentenceIndex}
                                text={sentence.text}
                                isActive={activeSegmentId === getSentenceSegmentId(idx, sentenceIndex)}
                            />
                        ))}
                    </p>
                ))}
            </div>

            <AnimatePresence>
                {showTranslation && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="border-t border-dashed border-border/50 mt-8 pt-8">
                            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">
                                Translation
                            </h3>
                            <div className="space-y-4">
                                {paragraphs.map((p, idx) => (
                                    <p key={idx} className="text-muted-foreground italic">
                                        {p.translation}
                                    </p>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}
