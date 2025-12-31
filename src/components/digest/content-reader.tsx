"use client";

import React, { useState, useEffect } from "react";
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
    FileText
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ContentItem, ReadingMode, ContentParagraph, ContentSentence } from "@/types/content";
import { FEED_CONFIG } from "@/constants/feed";
import { updateReadProgress, toggleBookmark } from "@/lib/content-service";
import { useAuth } from "@/components/auth-context";
import { Button } from "@/components/ui/button";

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

export function ContentReader({ item, onClose, onUpdate }: ContentReaderProps) {
    const { user } = useAuth();

    // Reading phase: start -> reading -> end
    type ReadingPhase = 'start' | 'reading' | 'end';
    const [phase, setPhase] = useState<ReadingPhase>('start');

    // State
    const [mode, setMode] = useState<ReadingMode>(FEED_CONFIG.defaultReadingMode);
    const [showTranslation, setShowTranslation] = useState(false);
    const [sentenceIndex, setSentenceIndex] = useState(0);
    const [paragraphIndex, setParagraphIndex] = useState(0);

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
            await updateReadProgress(user.uid, item.id, currentProgress, currentIdx);
            onUpdate();
        };

        const debounce = setTimeout(saveProgress, 500);
        return () => clearTimeout(debounce);
    }, [sentenceIndex, paragraphIndex, phase, mode, user?.uid, item.id]);

    // Handle bookmark
    const handleBookmark = async () => {
        if (!user?.uid) return;
        await toggleBookmark(user.uid, item.id);
        onUpdate();
    };

    // Start reading
    const handleStart = () => {
        setPhase('reading');
    };

    // Mark as completed
    const handleFinish = async () => {
        setPhase('end');
        if (user?.uid) {
            await updateReadProgress(user.uid, item.id, 100, 0);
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
            <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border/50">
                <div className="max-w-2xl mx-auto px-4 py-3">
                    <div className="flex items-center justify-between">
                        <button
                            onClick={onClose}
                            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5" />
                            <span className="text-sm font-medium truncate max-w-[200px]">
                                {item.title}
                            </span>
                        </button>

                        <div className="flex items-center gap-2">
                            {/* Translation toggle */}
                            <button
                                onClick={() => setShowTranslation(!showTranslation)}
                                className={cn(
                                    "p-2 rounded-full transition-colors",
                                    showTranslation
                                        ? "bg-primary/10 text-primary"
                                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                                )}
                                title="Toggle translation"
                            >
                                <Languages className="w-5 h-5" />
                            </button>

                            {/* Bookmark */}
                            <button
                                onClick={handleBookmark}
                                className={cn(
                                    "p-2 rounded-full transition-colors",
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
                    <div className="flex gap-1 mt-6 p-1 bg-muted rounded-full w-fit mx-auto">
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
                                            ? "bg-background text-foreground shadow-sm"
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

            {/* Content - scrollable for paragraph and article modes */}
            <div className={cn(
                "flex-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]",
                mode === 'sentence' && phase === 'reading' ? "overflow-hidden" : "overflow-y-auto"
            )}>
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
                                <div className="w-full max-w-md p-8 rounded-3xl bg-card border border-border/50">
                                    <h2 className="text-2xl font-bold mb-2">{item.title}</h2>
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
                                onNext={goNextParagraph}
                                onPrev={goPrevParagraph}
                            />
                        )}

                        {/* Reading: Article Mode */}
                        {phase === 'reading' && mode === 'article' && (
                            <div key="article">
                                <ArticleView
                                    paragraphs={item.paragraphs}
                                    showTranslation={showTranslation}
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
                                <div className="w-full max-w-md p-8 rounded-3xl bg-card border border-border/50">
                                    <div className="text-6xl mb-4">🎉</div>
                                    <h2 className="text-2xl font-bold mb-2">Completed!</h2>
                                    <p className="text-muted-foreground mb-6">
                                        Great job reading "{item.title}"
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
        </motion.div>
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
    onNext: () => void;
    onPrev: () => void;
}

function SentenceView({ current, index, total, showTranslation, onNext, onPrev }: SentenceViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col items-center justify-center min-h-[50vh]"
        >
            <div className="w-full max-w-lg p-8 rounded-3xl bg-card border border-border/50">
                <p className="text-2xl font-medium text-center leading-relaxed">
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
            <div className="flex items-center justify-between w-full max-w-md mx-auto mt-8 mb-8">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="rounded-full w-12 h-12"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <span className="text-sm font-medium text-muted-foreground">
                    {index + 1} / {total}
                </span>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    disabled={index === total - 1}
                    className="rounded-full w-12 h-12"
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
    onNext: () => void;
    onPrev: () => void;
}

function ParagraphView({ current, index, total, showTranslation, onNext, onPrev }: ParagraphViewProps) {
    return (
        <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col items-center justify-center min-h-[50vh]"
        >
            <div className="w-full max-w-lg p-8 rounded-3xl bg-card border border-border/50">
                <p className="text-lg leading-relaxed">{current.text}</p>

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
            <div className="flex items-center justify-between w-full max-w-md mx-auto mt-8 mb-8">
                <Button
                    variant="outline"
                    size="icon"
                    onClick={onPrev}
                    disabled={index === 0}
                    className="rounded-full w-12 h-12"
                >
                    <ChevronLeft className="w-6 h-6" />
                </Button>

                <span className="text-sm font-medium text-muted-foreground">
                    {index + 1} / {total}
                </span>

                <Button
                    variant="outline"
                    size="icon"
                    onClick={onNext}
                    disabled={index === total - 1}
                    className="rounded-full w-12 h-12"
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
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="prose prose-lg dark:prose-invert max-w-none"
        >
            <div className="space-y-6">
                {paragraphs.map((p, idx) => (
                    <p key={idx} className="text-lg leading-relaxed">
                        {p.text}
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
