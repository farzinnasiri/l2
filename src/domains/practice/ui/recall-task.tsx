"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { PracticeTaskEvidence, TaskType } from "@/domains/practice/logic";
import { createRecallPrompt } from "@/domains/practice/recall";
import type { Term } from "@/domains/vocabulary/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PRACTICE_MOTION, PRACTICE_RESULT_HOLD_MS } from "./practice-motion";
import { usePracticeContinue } from "./use-practice-continue";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

interface RecallTaskProps {
    taskType: Exclude<TaskType, "sentence-scramble" | "audio-recall">;
    term: Term;
    meaningIndex: number;
    exampleIndex: number;
    options?: string[];
    onComplete: (evidence: PracticeTaskEvidence) => Promise<void>;
    onCoachStateChange?: (state: {
        revealed?: boolean;
        outcome?: "correct" | "incorrect";
    }) => void;
}

export function RecallTask({ taskType, term, meaningIndex, exampleIndex, options = [], onComplete, onCoachStateChange }: RecallTaskProps) {
    const { language } = useLanguage();
    const { playSound } = useSoundEffects();
    const reduceMotion = useReducedMotion();
    const [resolution, setResolution] = useState<{ option: string; evidence: PracticeTaskEvidence } | null>(null);
    const [feedback, setFeedback] = useState<PracticeTaskEvidence | null>(null);
    const meaning = term.meanings[meaningIndex];
    const example = meaning.examples[exampleIndex];
    const sentence = example?.text.trim() || term.term;
    const prompt = useMemo(
        () => createRecallPrompt({
            context: taskType === "context-inference" ? example?.text : undefined,
            term: term.term,
            translation: meaning.translation,
        }),
        [example?.text, meaning.translation, taskType, term.term],
    );
    const { continuePractice, isContinuing } = usePracticeContinue(feedback, onComplete);

    useEffect(() => {
        const evidence = resolution?.evidence ?? feedback;
        onCoachStateChange?.({
            revealed: evidence !== null,
            ...(evidence ? { outcome: evidence.success ? "correct" as const : "incorrect" as const } : {}),
        });
    }, [feedback, onCoachStateChange, resolution]);

    useEffect(() => {
        if (!resolution) return;
        const timeoutId = window.setTimeout(
            () => setFeedback(resolution.evidence),
            PRACTICE_RESULT_HOLD_MS,
        );
        return () => window.clearTimeout(timeoutId);
    }, [resolution]);

    const handleOptionSelect = (option: string) => {
        if (feedback || resolution) return;
        const isCorrect = option.toLocaleLowerCase() === term.term.toLocaleLowerCase();
        const evidence = {
            success: isCorrect,
            peeked: false,
            usedOptions: true,
        };
        playSound(isCorrect ? "notification.success" : "notification.warning");
        setResolution({ option, evidence });
    };

    if (feedback) {
        return (
            <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                className="flex h-full w-full flex-col items-center justify-center space-y-6 p-6 text-center"
            >
                <div className="flex w-full flex-1 flex-col items-center justify-center space-y-6">
                    <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${feedback.success ? "bg-success-soft text-success-foreground" : "bg-learning-warning-soft text-learning-warning-foreground"}`}>
                        {feedback.success ? "You had it" : "We’ll keep this one close"}
                    </div>

                    <div className="space-y-2">
                        <div className="mb-2 text-4xl font-bold" lang={language}>{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

                    {example && (
                        <Card className="w-full max-w-md bg-secondary/20 p-6">
                            <div className="text-xl italic leading-relaxed text-muted-foreground/80" lang={language}>
                                &quot;{sentence}&quot;
                            </div>
                            {example.translation && (
                                <div className="mt-4 border-t border-border/50 pt-4 text-sm text-muted-foreground">
                                    {example.translation}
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
            transition={{ duration: PRACTICE_MOTION.ui, ease: PRACTICE_MOTION.easeOut }}
            className="flex min-h-full w-full flex-col justify-center space-y-6 py-6"
        >
            <div className="flex flex-col">
                <div className="pb-4 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground/40">
                        {taskType === "context-inference" ? "Choose the word that completes the sentence" : "Choose the correct term"}
                    </p>
                </div>
                <Card className="relative overflow-hidden border-2 bg-card p-5 shadow-sm sm:p-8">
                    {prompt.kind === "meaning" && (
                        <p className="mb-6 text-center text-base text-muted-foreground">
                            How do you say &quot;{prompt.translation}&quot;?
                        </p>
                    )}

                    <div className="text-center text-2xl font-medium leading-relaxed" lang={language}>
                        {prompt.parts.map((part, index) => part.isHidden ? (
                            <span
                                key={`hidden-${index}`}
                                role="img"
                                aria-label="Missing word"
                                className="relative inline-flex min-h-10 rounded-lg bg-foreground/85 px-4 py-1 align-middle shadow-inner"
                                style={{ minWidth: `${Math.max(3, Array.from(part.text).length)}ch` }}
                            >
                                <span aria-hidden="true" className="select-none text-transparent">•</span>
                            </span>
                        ) : (
                            <span key={`context-${index}`}>{part.text}</span>
                        ))}
                    </div>

                    {prompt.kind === "context" && example?.translation && (
                        <motion.div
                            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(8px)" }}
                            animate={{ opacity: 1, transform: "translateY(0px)" }}
                            transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                            className="mt-6 rounded-xl border border-dashed bg-secondary/30 p-4 text-center"
                        >
                            <div className="text-sm italic text-muted-foreground">
                                {example.translation}
                            </div>
                        </motion.div>
                    )}

                    <motion.div
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(12px)" }}
                        animate={{ opacity: 1, transform: "translateY(0px)" }}
                        transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                        className="mt-6 grid grid-cols-1 gap-3"
                    >
                        {options.map((option) => {
                            const selectedEvidence = resolution?.option === option ? resolution.evidence : null;
                            const selected = selectedEvidence !== null;
                            const correct = selectedEvidence?.success === true;
                            const incorrect = selectedEvidence?.success === false;

                            return (
                                <motion.div
                                    key={option}
                                    animate={reduceMotion || !selected
                                        ? { opacity: resolution && !selected ? 0.55 : 1 }
                                        : { opacity: 1, transform: "translateY(-2px)" }}
                                    transition={{ duration: PRACTICE_MOTION.ui, ease: PRACTICE_MOTION.easeOut }}
                                >
                                    <Button
                                        variant="outline"
                                        size="lg"
                                        disabled={resolution !== null}
                                        className={`h-auto min-h-14 w-full min-w-0 whitespace-normal break-words rounded-xl px-4 py-3 text-center text-base font-medium leading-snug disabled:opacity-100 sm:text-lg ${correct ? "border-success/60 bg-success-soft text-success-foreground" : incorrect ? "border-learning-warning/60 bg-learning-warning-soft text-learning-warning-foreground" : "hover:border-primary hover:bg-primary/10"}`}
                                        onClick={() => handleOptionSelect(option)}
                                        lang={language}
                                    >
                                        {option}
                                    </Button>
                                </motion.div>
                            );
                        })}
                    </motion.div>
                    {resolution && (
                        <span role="status" aria-live="polite" className="sr-only">
                            {resolution.evidence.success ? "Correct" : `Incorrect. The answer is ${term.term}`}
                        </span>
                    )}
                </Card>
            </div>
        </motion.div>
    );
}
