"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye, LayoutGrid } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PracticeTaskEvidence, TaskType } from "@/domains/practice/logic";
import { createRecallPrompt } from "@/domains/practice/recall";
import type { Term } from "@/domains/vocabulary/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { usePracticeContinue } from "./use-practice-continue";

interface RecallTaskProps {
    taskType: Exclude<TaskType, "sentence-scramble">;
    term: Term;
    meaningIndex: number;
    options?: string[];
    onComplete: (evidence: PracticeTaskEvidence) => Promise<void>;
    onCoachStateChange?: (state: {
        revealed?: boolean;
        outcome?: "correct" | "incorrect";
    }) => void;
}

export function RecallTask({ taskType, term, meaningIndex, options = [], onComplete, onCoachStateChange }: RecallTaskProps) {
    const { playSound } = useSoundEffects();
    const reduceMotion = useReducedMotion();
    const [revealed, setRevealed] = useState(false);
    const [showingOptions, setShowingOptions] = useState(false);
    const [feedback, setFeedback] = useState<PracticeTaskEvidence | null>(null);
    const meaning = term.meanings[meaningIndex];
    const sentence = meaning.contextPhrase?.trim() || term.term;
    const prompt = useMemo(
        () => createRecallPrompt({
            context: taskType === "context-inference" ? meaning.contextPhrase : undefined,
            term: term.term,
            translation: meaning.translation,
        }),
        [meaning.contextPhrase, meaning.translation, taskType, term.term],
    );
    const { continuePractice, isContinuing } = usePracticeContinue(feedback, onComplete);

    useEffect(() => {
        onCoachStateChange?.({
            revealed: revealed || showingOptions || feedback?.peeked === true,
            ...(feedback ? { outcome: feedback.success ? "correct" as const : "incorrect" as const } : {}),
        });
    }, [feedback, onCoachStateChange, revealed, showingOptions]);

    const handleOptionSelect = (option: string) => {
        if (feedback) return;
        const isCorrect = option.toLocaleLowerCase() === term.term.toLocaleLowerCase();
        playSound(isCorrect ? "notification.success" : "notification.warning");
        setFeedback({ success: isCorrect, peeked: true });
    };

    const handleGrade = (success: boolean) => {
        if (feedback) return;
        playSound(success ? "notification.success" : "notification.warning");
        setFeedback({ success, peeked: showingOptions });
    };

    const revealTerm = () => {
        if (revealed) return;
        playSound("overlay.expand");
        setRevealed(true);
    };

    if (feedback) {
        return (
            <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full w-full flex-col items-center justify-center space-y-6 p-6 text-center"
            >
                <div className="flex w-full flex-1 flex-col items-center justify-center space-y-6">
                    <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${feedback.success ? "bg-success-soft text-success-foreground" : "bg-learning-warning-soft text-learning-warning-foreground"}`}>
                        {feedback.success ? "Nicely done" : "Reviewing soon"}
                    </div>

                    <div className="space-y-2">
                        <div className="mb-2 text-4xl font-bold">{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

                    {meaning.contextPhrase && (
                        <Card className="w-full max-w-md bg-secondary/20 p-6">
                            <div className="text-xl italic leading-relaxed text-muted-foreground/80">
                                &quot;{sentence}&quot;
                            </div>
                            {meaning.contextTranslation && (
                                <div className="mt-4 border-t border-border/50 pt-4 text-sm text-muted-foreground">
                                    {meaning.contextTranslation}
                                </div>
                            )}
                        </Card>
                    )}
                </div>

                <Button
                    size="lg"
                    className="h-14 w-full max-w-xs rounded-2xl text-lg"
                    onClick={() => void continuePractice()}
                    disabled={isContinuing}
                >
                    {isContinuing ? "Saving…" : "Continue"}
                </Button>
            </motion.div>
        );
    }

    return (
        <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateX(16px)" }}
            animate={{ opacity: 1, transform: "translateX(0px)" }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateX(-12px)" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex min-h-full w-full flex-col space-y-6 py-6"
        >
            <div className="flex flex-col">
                <div className="pb-4 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground/40">
                        {taskType === "context-inference" ? "Infer meaning from context" : "Recall the term"}
                    </p>
                </div>
                <Card className="relative overflow-hidden border-2 bg-card p-5 shadow-sm sm:p-8">
                    {prompt.kind === "meaning" && (
                        <p className="mb-6 text-center text-base text-muted-foreground">
                            How do you say &quot;{prompt.translation}&quot;?
                        </p>
                    )}

                    <div className="text-center text-2xl font-medium leading-relaxed">
                        {prompt.parts.map((part, index) => part.isHidden ? (
                            <Button
                                key={`hidden-${index}`}
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={revealTerm}
                                disabled={revealed}
                                aria-label={revealed ? `Revealed term: ${part.text}` : "Reveal hidden term"}
                                className={`relative inline-flex h-auto min-h-10 rounded-lg px-4 py-1 align-middle disabled:opacity-100 ${revealed ? "bg-primary/10 font-bold text-primary" : "cursor-pointer bg-foreground/85 text-transparent shadow-inner hover:bg-foreground"}`}
                            >
                                {part.text}
                            </Button>
                        ) : (
                            <span key={`context-${index}`}>{part.text}</span>
                        ))}
                    </div>

                    {prompt.kind === "context" && meaning.contextTranslation && (
                        <motion.div
                            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(8px)" }}
                            animate={{ opacity: 1, transform: "translateY(0px)" }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="mt-6 rounded-xl border border-dashed bg-secondary/30 p-4 text-center"
                        >
                            <div className="text-sm italic text-muted-foreground">
                                {meaning.contextTranslation}
                            </div>
                        </motion.div>
                    )}

                    <AnimatePresence initial={false}>
                        {showingOptions && !revealed && options.length > 0 && (
                            <motion.div
                                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(12px)" }}
                                animate={{ opacity: 1, transform: "translateY(0px)" }}
                                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-8px)" }}
                                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                className="mt-6 grid grid-cols-1 gap-3"
                            >
                                {options.map((option) => (
                                    <Button
                                        key={option}
                                        variant="outline"
                                        size="lg"
                                        className="h-auto min-h-14 min-w-0 whitespace-normal break-words rounded-xl px-4 py-3 text-center text-base font-medium leading-snug hover:border-primary hover:bg-primary/10 sm:text-lg"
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
                                    className="h-14 rounded-2xl text-base font-medium text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                                    onClick={() => {
                                        playSound("overlay.expand");
                                        setShowingOptions(true);
                                    }}
                                >
                                    <LayoutGrid className="mr-2 h-4 w-4" />
                                    Show Options
                                </Button>
                                <p className="px-4 text-center text-xs text-muted-foreground/40">
                                    Revealing options blocks promotion for this term in this session.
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
                            variant="outline"
                            size="lg"
                            className="h-20 rounded-2xl border-learning-warning/30 bg-learning-warning-soft/50 text-lg font-bold text-learning-warning-foreground hover:bg-learning-warning-soft"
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
                            I knew it
                        </Button>
                    </div>
                )}
            </div>
        </motion.div>
    );
}
