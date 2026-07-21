"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye, LayoutGrid } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createContextInferencePrompt } from "@/domains/practice/context-inference";
import type { Term } from "@/domains/vocabulary/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

interface ContextInferenceTaskProps {
    term: Term;
    meaningIndex: number;
    options?: string[];
    onComplete: (success: boolean, peeked: boolean) => Promise<void>;
}

export function ContextInferenceTask({ term, meaningIndex, options = [], onComplete }: ContextInferenceTaskProps) {
    const { playSound } = useSoundEffects();
    const reduceMotion = useReducedMotion();
    const [revealed, setRevealed] = useState(false);
    const [showingOptions, setShowingOptions] = useState(false);
    const [feedback, setFeedback] = useState<{ success: boolean; peeked: boolean } | null>(null);
    const [isContinuing, setIsContinuing] = useState(false);
    const continuingRef = useRef(false);
    const meaning = term.meanings[meaningIndex];
    const sentence = meaning.contextPhrase?.trim() || term.term;
    const prompt = useMemo(
        () => createContextInferencePrompt(
            sentence,
            term.term,
            meaning.translation,
            meaning.contextTranslation,
        ),
        [meaning.contextTranslation, meaning.translation, sentence, term.term],
    );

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

    const handleContinue = async () => {
        if (!feedback || continuingRef.current) return;
        continuingRef.current = true;
        setIsContinuing(true);
        playSound("navigation.forward");
        try {
            await onComplete(feedback.success, feedback.peeked);
        } finally {
            continuingRef.current = false;
            setIsContinuing(false);
        }
    };

    const revealTerm = () => {
        if (revealed) return;
        playSound("overlay.expand");
        setRevealed(true);
    };

    if (feedback) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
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
                    onClick={() => void handleContinue()}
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
            className="flex h-full w-full flex-col space-y-6"
        >
            <div className="flex flex-1 flex-col justify-center">
                <div className="pb-4 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground/40">
                        {prompt.kind === "context" ? "Infer meaning from context" : "Recall the term"}
                    </p>
                </div>
                <Card className="relative overflow-hidden border-2 bg-card p-8 shadow-sm">
                    {prompt.kind === "meaning" && (
                        <p className="mb-6 text-center text-base text-muted-foreground">
                            How do you say &quot;{prompt.translation}&quot;?
                        </p>
                    )}

                    <div className="text-center text-2xl font-medium leading-relaxed">
                        {prompt.parts.map((part, index) => part.isHidden ? (
                            <button
                                key={`hidden-${index}`}
                                type="button"
                                onClick={revealTerm}
                                disabled={revealed}
                                aria-label={revealed ? `Revealed term: ${part.text}` : "Reveal hidden term"}
                                className={`relative inline-flex min-h-10 items-center justify-center rounded-lg px-4 py-1 align-middle transition-[background-color,box-shadow,color] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${revealed ? "bg-primary/10 font-bold text-primary" : "cursor-pointer bg-foreground/85 text-transparent shadow-inner hover:bg-foreground"}`}
                            >
                                {part.text}
                            </button>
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
                                className="mt-6 grid grid-cols-2 gap-3"
                            >
                                {options.map((option) => (
                                    <Button
                                        key={option}
                                        variant="outline"
                                        size="lg"
                                        className="h-14 rounded-xl text-lg font-medium hover:border-primary hover:bg-primary/10"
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
