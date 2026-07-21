"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { IconTooltip } from "@/components/ui/icon-tooltip";
import {
    createSentenceScrambleState,
    reduceSentenceScramble,
} from "@/domains/practice/sentence-scramble";
import type { Term } from "@/domains/vocabulary/model";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

interface SentenceScrambleTaskProps {
    taskId: string;
    term: Term;
    meaningIndex: number;
    onComplete: (success: boolean, peeked: boolean) => Promise<void>;
}

export function SentenceScrambleTask({ taskId, term, meaningIndex, onComplete }: SentenceScrambleTaskProps) {
    const { playSound } = useSoundEffects();
    const reduceMotion = useReducedMotion();
    const meaning = term.meanings[meaningIndex];
    const sentence = meaning.contextPhrase?.trim() || term.term;
    const translationHint = meaning.contextTranslation || meaning.translation;
    const { prefix, suffix, answerWords } = useMemo(
        () => createSentenceWindow(sentence, term.term),
        [sentence, term.term],
    );
    const [scramble, dispatch] = useReducer(
        reduceSentenceScramble,
        undefined,
        () => createSentenceScrambleState(answerWords, taskId),
    );
    const [isContinuing, setIsContinuing] = useState(false);
    const continuingRef = useRef(false);

    useEffect(() => {
        if (scramble.phase !== "settling") return;
        playSound("notification.success");
        const timeoutId = window.setTimeout(
            () => dispatch({ type: "show-feedback" }),
            reduceMotion ? 0 : 160,
        );
        return () => window.clearTimeout(timeoutId);
    }, [playSound, reduceMotion, scramble.phase]);

    useEffect(() => {
        if (!scramble.mistakeVisible) return;
        playSound("notification.warning");
        const version = scramble.mistakeVersion;
        const timeoutId = window.setTimeout(
            () => dispatch({ type: "clear-mistake", version }),
            reduceMotion ? 120 : 180,
        );
        return () => window.clearTimeout(timeoutId);
    }, [playSound, reduceMotion, scramble.mistakeVersion, scramble.mistakeVisible]);

    const handleTileClick = (tokenId: string) => {
        if (scramble.phase !== "answering") return;
        const token = scramble.remainingTokens.find((candidate) => candidate.id === tokenId);
        const expectedWord = scramble.answerWords[scramble.placedTokens.length];
        if (token?.text === expectedWord) playSound("interaction.subtle");
        dispatch({ type: "select", tokenId });
    };

    const handleNext = async () => {
        if (continuingRef.current || scramble.success === null) return;
        continuingRef.current = true;
        setIsContinuing(true);
        playSound("navigation.forward");
        try {
            await onComplete(scramble.success, scramble.hintRevealed);
        } finally {
            continuingRef.current = false;
            setIsContinuing(false);
        }
    };

    const revealTranslation = () => {
        if (scramble.hintRevealed || scramble.phase !== "answering") return;
        playSound("overlay.expand");
        dispatch({ type: "reveal-hint" });
    };

    if (scramble.phase === "feedback") {
        const succeededWithoutHint = scramble.success && !scramble.hintRevealed;
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full w-full flex-col items-center justify-center space-y-6 p-6 text-center"
            >
                <div className="flex w-full flex-1 flex-col items-center justify-center space-y-6">
                    <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${succeededWithoutHint ? "bg-success-soft text-success-foreground" : "bg-learning-warning-soft text-learning-warning-foreground"}`}>
                        {succeededWithoutHint ? "Correct" : scramble.success ? "Correct with hint" : "Here is the answer"}
                    </div>

                    <div className="space-y-2">
                        <div className="mb-2 text-4xl font-bold">{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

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
                </div>

                <Button
                    size="lg"
                    className="h-14 w-full max-w-xs rounded-2xl text-lg"
                    onClick={() => void handleNext()}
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
            className="flex min-h-full w-full flex-col justify-start gap-8 py-6"
        >
            <div className="space-y-4">
                <div className="pb-2 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground/40">Reconstruct the sentence</p>
                </div>

                <Card className={`relative flex min-h-60 flex-wrap content-center justify-center gap-2 border-2 bg-secondary/10 p-6 transition-[background-color,border-color] duration-[var(--duration-fast)] ${scramble.mistakeVisible ? "border-learning-warning/60 bg-learning-warning-soft/30" : ""}`}>
                    <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-3">
                        {prefix.map((word, index) => (
                            <span key={`prefix-${index}`} className="px-1 text-lg opacity-40">{word}</span>
                        ))}

                        {prefix.length > 0 && <span className="mx-1 text-lg opacity-20">…</span>}

                        {scramble.placedTokens.map((token) => (
                            <motion.span
                                key={token.id}
                                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                                animate={{ opacity: 1, transform: "scale(1)" }}
                                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                className="rounded-xl bg-primary px-3 py-1 text-lg font-bold text-primary-foreground shadow-md"
                            >
                                {token.text}
                            </motion.span>
                        ))}

                        {scramble.phase === "answering" && (
                            <div aria-hidden="true" className="h-9 w-16 rounded-xl border-2 border-dashed border-muted-foreground/30" />
                        )}

                        {suffix.length > 0 && <span className="mx-1 text-lg opacity-20">…</span>}
                        {suffix.map((word, index) => (
                            <span key={`suffix-${index}`} className="px-1 text-lg opacity-40">{word}</span>
                        ))}
                    </div>

                    {translationHint && (
                        <div className="mt-5 min-h-12 w-full border-t border-dashed border-border/60 pt-4 text-center text-sm italic text-muted-foreground">
                            <span className={scramble.hintRevealed ? "opacity-100" : "opacity-0"} aria-hidden={!scramble.hintRevealed}>
                                {translationHint}
                            </span>
                        </div>
                    )}

                    {translationHint && (
                        <div className="absolute inset-x-0 -bottom-5 flex justify-center">
                            <IconTooltip label={scramble.hintRevealed ? "Translation shown" : "Reveal translation"}>
                                <button
                                    type="button"
                                    onClick={revealTranslation}
                                    disabled={scramble.hintRevealed || scramble.phase !== "answering"}
                                    className="grid size-10 place-items-center rounded-full border border-border/70 bg-background text-muted-foreground shadow-sm transition-colors duration-[var(--duration-fast)] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-default disabled:border-primary/25 disabled:bg-primary/10 disabled:text-primary"
                                    aria-label={scramble.hintRevealed ? "Translation shown" : "Reveal translation"}
                                >
                                    <Eye className="size-4" />
                                </button>
                            </IconTooltip>
                        </div>
                    )}
                </Card>
            </div>

            <div className="min-h-32">
                <div className="flex flex-wrap justify-center gap-3" aria-label="Available words">
                    <AnimatePresence mode="popLayout" initial={false}>
                        {scramble.remainingTokens.map((token) => (
                            <motion.div
                                key={token.id}
                                layout={reduceMotion ? false : "position"}
                                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            >
                                <button
                                    type="button"
                                    onClick={() => handleTileClick(token.id)}
                                    disabled={scramble.phase !== "answering"}
                                    className={`rounded-2xl border border-border border-b-4 bg-card px-4 py-3 text-lg font-semibold shadow-md transition-[background-color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:bg-accent active:scale-[0.97] disabled:pointer-events-none ${scramble.mistakeVisible ? "border-learning-warning/50" : ""}`}
                                >
                                    {token.text}
                                </button>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </div>

            <div className="flex justify-center">
                <Button
                    variant="outline"
                    className="h-12 rounded-xl border-learning-warning/30 bg-learning-warning-soft/40 px-8 font-semibold text-learning-warning-foreground shadow-sm hover:bg-learning-warning-soft"
                    onClick={() => {
                        playSound("overlay.expand");
                        dispatch({ type: "give-up" });
                    }}
                    disabled={scramble.phase !== "answering"}
                >
                    Show Answer
                </Button>
            </div>
        </motion.div>
    );
}

function createSentenceWindow(sentence: string, term: string) {
    const words = sentence.split(/\s+/).filter(Boolean);
    const termIndex = words.findIndex((word) => word.toLocaleLowerCase().includes(term.toLocaleLowerCase()));

    if (words.length <= 12 || termIndex === -1) {
        return { prefix: [] as string[], suffix: [] as string[], answerWords: words };
    }

    const start = Math.max(0, termIndex - 2);
    const end = Math.min(words.length, termIndex + 3);
    return {
        prefix: words.slice(0, start),
        suffix: words.slice(end),
        answerWords: words.slice(start, end),
    };
}
