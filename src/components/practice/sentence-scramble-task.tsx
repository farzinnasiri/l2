"use client";

import type { Term } from "@/types";
import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useSoundEffects } from "@/components/sound-effects-provider";
import { Eye } from "lucide-react";

interface SentenceScrambleTaskProps {
    term: Term;
    meaningIndex: number;
    onComplete: (success: boolean, peeked: boolean) => void;
}

export function SentenceScrambleTask({ term, meaningIndex, onComplete }: SentenceScrambleTaskProps) {
    const { playSound } = useSoundEffects();
    const meaning = term.meanings[meaningIndex];
    const sentence = meaning.contextPhrase || "";
    const translationHint = meaning.contextTranslation || meaning.translation;

    // Logic for long sentences: only scramble a window around the term
    const {
        prefix,
        suffix,
        originalScramble
    } = useMemo(() => {
        // Clean up punctuation for comparison but keep for display
        const words = sentence.split(' ');
        const termIndex = words.findIndex(w => w.toLowerCase().includes(term.term.toLowerCase()));

        if (words.length <= 12 || termIndex === -1) {
            return {
                prefix: [],
                suffix: [],
                originalScramble: [...words]
            };
        }

        // Window of 5 words around term
        const start = Math.max(0, termIndex - 2);
        const end = Math.min(words.length, termIndex + 3);

        return {
            prefix: words.slice(0, start),
            suffix: words.slice(end),
            originalScramble: words.slice(start, end)
        };
    }, [sentence, term.term]);

    const [pool, setPool] = useState<string[]>(() => shuffleWords(originalScramble));
    const [selections, setSelections] = useState<string[]>([]);
    const [shake, setShake] = useState(false);
    const [translationRevealed, setTranslationRevealed] = useState(false);
    const [feedback, setFeedback] = useState<{ success: boolean; peeked: boolean } | null>(null);

    const handleTileClick = (word: string, index: number) => {
        const expectedWord = originalScramble[selections.length];

        if (word === expectedWord) {
            playSound("practice.tile");
            setSelections(prev => [...prev, word]);
            setPool(prev => prev.filter((_, i) => i !== index));
            setShake(false);

            // Check completion
            if (selections.length + 1 === originalScramble.length) {
                setTimeout(() => {
                    playSound("practice.correct");
                    setFeedback({ success: true, peeked: translationRevealed });
                }, 300);
            }
        } else {
            playSound("practice.incorrect");
            setShake(true);
            setTimeout(() => setShake(false), 500);
        }
    };

    const handleNext = () => {
        playSound("ui.tap");
        if (feedback) onComplete(feedback.success, feedback.peeked);
    };

    const revealTranslation = () => {
        if (translationRevealed) return;
        playSound("practice.reveal");
        setTranslationRevealed(true);
    };

    if (feedback) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex flex-col h-full w-full space-y-6 items-center justify-center p-6 text-center"
            >
                <div className="flex-1 flex flex-col items-center justify-center space-y-6 w-full">
                    <div className={`text-xs font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full ${feedback.success && !feedback.peeked ? 'bg-green-500/10 text-green-500' : 'bg-orange-500/10 text-orange-500'}`}>
                        {feedback.success && !feedback.peeked ? "Correct!" : feedback.success ? "Correct with hint" : "Here is the answer"}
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
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex min-h-full w-full flex-col justify-center gap-8 py-6"
        >
            <div className="space-y-4">
                <div className="text-center pb-2">
                    <p className="text-xs font-bold text-muted-foreground/40 uppercase tracking-[0.2em] mb-2">Reconstruct the sentence</p>
                </div>

                <Card className={`relative p-6 border-2 min-h-[120px] flex flex-wrap content-center justify-center gap-2 bg-secondary/10 transition-colors duration-300 ${shake ? 'border-red-500/50 bg-red-500/5' : ''}`}>
                    <div className="w-full flex flex-wrap justify-center items-center gap-x-2 gap-y-3">
                        {prefix.map((w, i) => (
                            <span key={`pre-${i}`} className="text-lg opacity-40 px-1">{w}</span>
                        ))}

                        {prefix.length > 0 && <span className="text-lg opacity-20 mx-1">...</span>}

                        {selections.map((w, i) => (
                            <motion.span
                                key={`sel-${i}`}
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="bg-primary text-primary-foreground px-3 py-1 rounded-xl text-lg font-bold shadow-md"
                            >
                                {w}
                            </motion.span>
                        ))}

                        {selections.length < originalScramble.length && (
                            <div className="h-9 w-16 border-2 border-dashed border-muted-foreground/30 rounded-xl" />
                        )}

                        {selections.length < originalScramble.length && suffix.length > 0 && (
                            <span className="text-lg opacity-20 mx-1">...</span>
                        )}

                        {selections.length === originalScramble.length && suffix.map((w, i) => (
                            <motion.span
                                key={`suf-${i}`}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 0.4 }}
                                className="text-lg px-1"
                            >
                                {w}
                            </motion.span>
                        ))}
                    </div>
                    <AnimatePresence>
                        {translationRevealed && translationHint && (
                            <motion.div
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 8 }}
                                className="mt-5 w-full border-t border-dashed border-border/60 pt-4 text-center text-sm italic text-muted-foreground"
                            >
                                {translationHint}
                            </motion.div>
                        )}
                    </AnimatePresence>
                    {translationHint && (
                        <div className="absolute inset-x-0 -bottom-5 flex justify-center">
                            <button
                                type="button"
                                onClick={revealTranslation}
                                disabled={translationRevealed}
                                className="
                                    grid size-10 place-items-center rounded-full border border-border/70 bg-background text-muted-foreground
                                    shadow-sm transition-colors hover:bg-muted hover:text-foreground
                                    disabled:cursor-default disabled:border-primary/25 disabled:bg-primary/10 disabled:text-primary
                                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50
                                "
                                aria-label={translationRevealed ? "Translation shown" : "Reveal translation"}
                                title={translationRevealed ? "Translation shown" : "Reveal translation"}
                            >
                                <Eye className="size-4" />
                            </button>
                        </div>
                    )}
                </Card>
            </div>

            <div>
                <motion.div
                    animate={shake ? { x: [-10, 10, -10, 10, 0] } : {}}
                    className="flex flex-wrap justify-center gap-3"
                >
                    <AnimatePresence>
                        {pool.map((word, i) => (
                            <motion.button
                                key={`${word}-${i}`}
                                layout
                                initial={{ scale: 0, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0, opacity: 0 }}
                                onClick={() => handleTileClick(word, i)}
                                className={`
                                    px-4 py-3 rounded-2xl text-lg font-semibold shadow-md border-b-4 
                                    bg-card border-border active:border-b-0 active:translate-y-1 transition-all
                                    hover:bg-accent
                                    ${shake ? 'border-red-500/50' : ''}
                                `}
                            >
                                {word}
                            </motion.button>
                        ))}
                    </AnimatePresence>
                </motion.div>
            </div>

            <div className="flex justify-center">
                <Button
                    variant="ghost"
                    className="h-12 rounded-xl px-8 font-semibold shadow-sm bg-[#7a0115] hover:bg-[#9a0120] text-white"
                    onClick={() => {
                        playSound("practice.reveal");
                        setFeedback({ success: false, peeked: translationRevealed });
                    }}
                >
                    Give Up
                </Button>
            </div>
        </motion.div>
    );
}

function shuffleWords(words: string[]): string[] {
    return [...words].sort(() => Math.random() - 0.5);
}
