"use client";

import { Term } from "@/types";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Eye, LayoutGrid } from "lucide-react";

interface ContextInferenceTaskProps {
    term: Term;
    meaningIndex: number;
    options?: string[];
    onComplete: (success: boolean, peeked: boolean) => void;
}

export function ContextInferenceTask({ term, meaningIndex, options = [], onComplete }: ContextInferenceTaskProps) {
    const [revealed, setRevealed] = useState(false);
    const [showingOptions, setShowingOptions] = useState(false);
    const [selectedOption, setSelectedOption] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ success: boolean; peeked: boolean } | null>(null);
    const meaning = term.meanings[meaningIndex];

    const sentence = meaning.contextPhrase || `${term.term} translation is ${meaning.translation}`;

    // Highlight the term in the sentence
    const parts = sentence.split(new RegExp(`(\\b${term.term}\\b)`, 'gi'));

    const handleOptionSelect = (option: string) => {
        setSelectedOption(option);
        const isCorrect = option.toLowerCase() === term.term.toLowerCase();
        // Show Options counts as peeked (blocks promotion)
        setFeedback({ success: isCorrect, peeked: true });
    };

    const handleGrade = (success: boolean) => {
        setFeedback({ success, peeked: showingOptions });
    };

    const handleNext = () => {
        if (feedback) onComplete(feedback.success, feedback.peeked);
    };

    // Feedback screen after interaction
    if (feedback) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col h-full space-y-6 items-center justify-center p-6 text-center"
            >
                <div className="flex-1 flex flex-col items-center justify-center space-y-6 w-full">
                    <div className={`text-xs font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full ${feedback.success ? 'bg-green-500/10 text-green-500' : 'bg-orange-500/10 text-orange-500'}`}>
                        {feedback.success ? "Nicely done!" : "Reviewing soon"}
                    </div>

                    <div className="space-y-2">
                        <div className="text-4xl font-bold mb-2">{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

                    <Card className="p-6 bg-secondary/20 w-full max-w-md">
                        <div className="text-xl italic text-muted-foreground/80 leading-relaxed">
                            "{sentence}"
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
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex flex-col h-full w-full space-y-6"
        >
            <div className="flex-1 flex flex-col justify-center">
                <div className="text-center pb-4">
                    <p className="text-xs font-bold text-muted-foreground/40 uppercase tracking-[0.2em]">Infer meaning from context</p>
                </div>
                <Card className="p-8 border-2 shadow-xl bg-card relative overflow-hidden">

                    <div className="text-2xl leading-relaxed text-center font-medium">
                        {parts.map((part, i) => (
                            part.toLowerCase() === term.term.toLowerCase() ? (
                                <span
                                    key={i}
                                    onClick={() => setRevealed(true)}
                                    className={`
                                        relative cursor-pointer px-4 py-1 rounded-lg transition-all duration-500 select-none inline-flex items-center justify-center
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
                                                x: ['-100%', '100%'],
                                            }}
                                            transition={{
                                                duration: 1.5,
                                                repeat: Infinity,
                                                ease: 'linear'
                                            }}
                                        />
                                    )}
                                    {part}
                                </span>
                            ) : (
                                <span key={i}>{part}</span>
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
                                        className="h-14 rounded-xl text-lg font-medium hover:bg-primary/10 hover:border-primary transition-all"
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
                                    className="h-14 rounded-2xl text-base font-medium text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all"
                                    onClick={() => setShowingOptions(true)}
                                >
                                    <LayoutGrid className="mr-2 h-4 w-4" />
                                    Show Options
                                </Button>
                                <p className="text-xs text-muted-foreground/40 text-center px-4">
                                    with revealing the options, this term won't level up this session.
                                </p>
                            </div>
                        )}
                        <Button
                            variant="default"
                            size="lg"
                            className="h-16 rounded-2xl text-lg font-bold shadow-lg"
                            onClick={() => setRevealed(true)}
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
                            Didn't Know
                        </Button>
                        <Button
                            variant="default"
                            size="lg"
                            className="h-20 rounded-2xl text-lg font-bold bg-emerald-600 hover:bg-emerald-700"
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
