"use client";

import type { Term } from "@/domains/vocabulary/model";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Eye, LayoutGrid } from "lucide-react";
import { useSoundEffects } from "@/components/sound-effects-provider";

interface ContextInferenceTaskProps {
    term: Term;
    meaningIndex: number;
    options?: string[];
    onComplete: (success: boolean, peeked: boolean) => void;
}

export function ContextInferenceTask({ term, meaningIndex, options = [], onComplete }: ContextInferenceTaskProps) {
    const { playSound } = useSoundEffects();
    const [revealed, setRevealed] = useState(false);
    const [showingOptions, setShowingOptions] = useState(false);
    const [feedback, setFeedback] = useState<{ success: boolean; peeked: boolean } | null>(null);
    const meaning = term.meanings[meaningIndex];

    const sentence = meaning.contextPhrase || `${term.term} translation is ${meaning.translation}`;
    const maskedSentence = maskPracticeTerm(sentence, term.term, meaning.contextTranslation, meaning.translation);

    const handleOptionSelect = (option: string) => {
        const isCorrect = option.toLowerCase() === term.term.toLowerCase();
        playSound(isCorrect ? "notification.success" : "notification.warning");
        setFeedback({ success: isCorrect, peeked: true });
    };

    const handleGrade = (success: boolean) => {
        playSound(success ? "notification.success" : "notification.warning");
        setFeedback({ success, peeked: showingOptions });
    };

    const handleNext = () => {
        playSound("navigation.forward");
        if (feedback) onComplete(feedback.success, feedback.peeked);
    };

    const revealTerm = () => {
        if (!revealed) playSound("overlay.expand");
        setRevealed(true);
    };

    // Feedback screen after interaction
    if (feedback) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col h-full space-y-6 items-center justify-center p-6 text-center"
            >
                <div className="flex-1 flex flex-col items-center justify-center space-y-6 w-full">
                    <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${feedback.success ? 'bg-success-soft text-success-foreground' : 'bg-learning-warning-soft text-learning-warning-foreground'}`}>
                        {feedback.success ? "Nicely done!" : "Reviewing soon"}
                    </div>

                    <div className="space-y-2">
                        <div className="text-4xl font-bold mb-2">{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

                    <Card className="p-6 bg-secondary/20 w-full max-w-md">
                        <div className="text-xl italic text-muted-foreground/80 leading-relaxed">
                            &quot;{sentence}&quot;
                        </div>
                        {meaning.contextTranslation && (
                            <div className="text-sm text-muted-foreground mt-4 pt-4 border-t border-border/50">
                                {meaning.contextTranslation}
                            </div>
                        )}
                    </Card>
                </div>

                <Button
                    size="lg"
                    className="w-full max-w-xs h-14 text-lg rounded-2xl"
                    onClick={handleNext}
                >
                    Next
                </Button>
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, transform: "translateX(16px)" }}
            animate={{ opacity: 1, transform: "translateX(0px)" }}
            exit={{ opacity: 0, transform: "translateX(-12px)" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col h-full w-full space-y-6"
        >
            <div className="flex-1 flex flex-col justify-center">
                <div className="text-center pb-4">
                    <p className="text-xs font-bold text-muted-foreground/40 uppercase tracking-[0.2em]">Infer meaning from context</p>
                </div>
                <Card className="p-8 border-2 shadow-xl bg-card relative overflow-hidden">

                    <div className="text-2xl leading-relaxed text-center font-medium">
                        {maskedSentence.map((part, i) => (
                            part.isHidden ? (
                                <span
                                    key={i}
                                    onClick={revealTerm}
                                    className={`
                                        relative cursor-pointer px-4 py-1 rounded-lg transition-[color,background-color,box-shadow,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] select-none inline-flex items-center justify-center
                                        ${revealed
                                            ? 'bg-primary/10 text-primary font-bold'
                                            : 'bg-slate-800 dark:bg-slate-200 text-transparent shadow-inner overflow-hidden hover:scale-[1.02]'
                                        }
                                    `}
                                >
                                    {/* Shimmer effect for unrevealed state */}
                                    {!revealed && (
                                        <motion.div
                                            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent dark:via-black/5 w-full h-full"
                                            animate={{
                                                transform: ['translateX(-100%)', 'translateX(100%)'],
                                            }}
                                            transition={{
                                                duration: 0.9,
                                                repeat: 0,
                                                ease: 'linear'
                                            }}
                                        />
                                    )}
                                    {part.text}
                                </span>
                            ) : (
                                <span key={i}>{part.text}</span>
                            )
                        ))}
                    </div>

                    {/* Always show sentence translation to help infer meaning */}
                    {meaning.contextTranslation && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="mt-6 p-4 bg-secondary/30 rounded-xl text-center border border-dashed"
                        >
                            <div className="text-sm text-muted-foreground italic">
                                {meaning.contextTranslation}
                            </div>
                        </motion.div>
                    )}

                    {/* Multiple choice options */}
                    <AnimatePresence>
                        {showingOptions && !revealed && options.length > 0 && (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="mt-6 grid grid-cols-2 gap-3"
                            >
                                {options.map((option, i) => (
                                    <Button
                                        key={i}
                                        variant="outline"
                                        size="lg"
                                        className="h-14 rounded-xl text-lg font-medium hover:bg-primary/10 hover:border-primary"
                                        onClick={() => handleOptionSelect(option)}
                                    >
                                        {option}
                                    </Button>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </Card>
            </div>

            <div className="space-y-4">
                {!revealed ? (
                    <div className="flex flex-col gap-3">
                        {!showingOptions && options.length > 0 && (
                            <div className="flex flex-col gap-1.5">
                                <Button
                                    variant="ghost"
                                    size="lg"
                                    className="h-14 rounded-2xl text-base font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                                    onClick={() => {
                                        playSound("overlay.expand");
                                        setShowingOptions(true);
                                    }}
                                >
                                    <LayoutGrid className="mr-2 h-4 w-4" />
                                    Show Options
                                </Button>
                                <p className="text-xs text-muted-foreground/40 text-center px-4">
                                    Revealing options blocks this term from leveling up this session.
                                </p>
                            </div>
                        )}
                        <Button
                            variant="default"
                            size="lg"
                            className="h-16 rounded-2xl text-lg font-bold shadow-lg"
                            onClick={revealTerm}
                        >
                            <Eye className="mr-2 h-5 w-5" />
                            Reveal Term
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-4">
                        <Button
                            variant="destructive"
                            size="lg"
                            className="h-20 rounded-2xl text-lg font-bold"
                            onClick={() => handleGrade(false)}
                        >
                            Did not know
                        </Button>
                        <Button
                            variant="default"
                            size="lg"
                            className="h-20 rounded-2xl bg-success text-lg font-bold text-background hover:bg-success/90"
                            onClick={() => handleGrade(true)}
                        >
                            Knew It
                        </Button>
                    </div>
                )}
            </div>

        </motion.div>
    );
}

type MaskedSentencePart = {
    text: string;
    isHidden: boolean;
};

function escapeRegExp(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitByMatch(sentence: string, matchStart: number, matchEnd: number): MaskedSentencePart[] {
    return [
        { text: sentence.slice(0, matchStart), isHidden: false },
        { text: sentence.slice(matchStart, matchEnd), isHidden: true },
        { text: sentence.slice(matchEnd), isHidden: false },
    ].filter((part) => part.text.length > 0);
}

function findExactTermRange(sentence: string, term: string) {
    const escaped = escapeRegExp(term.trim());
    if (!escaped) return null;
    const exactMatch = new RegExp(`(^|[^\\p{L}\\p{N}_])(${escaped})(?=$|[^\\p{L}\\p{N}_])`, "iu").exec(sentence);
    if (!exactMatch || exactMatch.index === undefined) return null;
    const prefixLength = exactMatch[1]?.length ?? 0;
    const start = exactMatch.index + prefixLength;
    return { start, end: start + exactMatch[2].length };
}

function findAlignedRange(sentence: string, contextTranslation?: string, targetTranslation?: string) {
    if (!contextTranslation || !targetTranslation) return null;

    const sourceWords = Array.from(sentence.matchAll(/[\p{L}\p{N}'’]+/gu));
    const translationWords = contextTranslation.match(/[\p{L}\p{N}'’]+/gu) ?? [];
    const targetWordCount = Math.max(1, targetTranslation.match(/[\p{L}\p{N}'’]+/gu)?.length ?? 1);

    if (sourceWords.length === 0 || translationWords.length === 0) return null;

    const targetIndex = contextTranslation.toLowerCase().indexOf(targetTranslation.toLowerCase());
    const translationPrefix = targetIndex >= 0 ? contextTranslation.slice(0, targetIndex) : "";
    const wordsBeforeTarget = translationPrefix.match(/[\p{L}\p{N}'’]+/gu)?.length ?? 0;
    const sourceIndex = Math.min(sourceWords.length - 1, Math.max(0, wordsBeforeTarget));
    const sourceSpan = Math.min(sourceWords.length - sourceIndex, targetWordCount);
    const start = sourceWords[sourceIndex].index ?? 0;
    const lastWord = sourceWords[sourceIndex + sourceSpan - 1];
    const end = (lastWord.index ?? start) + lastWord[0].length;

    return { start, end };
}

function maskPracticeTerm(
    sentence: string,
    term: string,
    contextTranslation?: string,
    targetTranslation?: string,
): MaskedSentencePart[] {
    const exactRange = findExactTermRange(sentence, term);
    if (exactRange) return splitByMatch(sentence, exactRange.start, exactRange.end);

    const alignedRange = findAlignedRange(sentence, contextTranslation, targetTranslation);
    if (alignedRange) return splitByMatch(sentence, alignedRange.start, alignedRange.end);

    return [{ text: sentence, isHidden: false }];
}
