"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { Check, MoveHorizontal, RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
    createSentenceScrambleState,
    reduceSentenceScramble,
    type SentenceScramblePrompt,
    type SentenceScrambleState,
} from "@/domains/practice/sentence-scramble";
import type { PracticeTaskEvidence } from "@/domains/practice/logic";
import type { SentenceScrambleVariation } from "@/domains/practice/sentence-scramble";
import type { Term } from "@/domains/vocabulary/model";
import { toPracticeSpeechText } from "@/domains/practice/speech";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useTTS } from "@/platform/audio/tts-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PracticeAudioIcon } from "./practice-audio-icon";
import {
    PRACTICE_ERROR_HOLD_MS,
    PRACTICE_MOTION,
    PRACTICE_RESULT_HOLD_MS,
} from "./practice-motion";
import { usePracticeContinue } from "./use-practice-continue";

interface SentenceScrambleTaskProps {
    taskId: string;
    term: Term;
    meaningIndex: number;
    prompt: SentenceScramblePrompt;
    variation: SentenceScrambleVariation;
    audioMode?: boolean;
    onComplete: (evidence: PracticeTaskEvidence) => Promise<void>;
    onCoachStateChange?: (state: {
        attempt?: string;
        revealed?: boolean;
        outcome?: "correct" | "incorrect";
    }) => void;
}

export function SentenceScrambleTask({ taskId, term, meaningIndex, prompt, variation, audioMode = false, onComplete, onCoachStateChange }: SentenceScrambleTaskProps) {
    const { language } = useLanguage();
    const speechLanguage = LANGUAGES[language].label;
    const { playSound } = useSoundEffects();
    const {
        play: playTTS,
        prefetch: prefetchTTS,
        stop: stopTTS,
        isLoading: isTTSLoading,
        isPlaying: isTTSPlaying,
        currentText: currentTTSText,
    } = useTTS();
    const reduceMotion = useReducedMotion();
    const meaning = term.meanings[meaningIndex];
    const sentence = meaning.contextPhrase?.trim() || term.term;
    const spokenSentence = toPracticeSpeechText(sentence);
    const sentenceMeaning = meaning.contextTranslation || meaning.translation;
    const { answerWords, hasLeadingOmission, hasTrailingOmission } = prompt;
    const [isSkipping, setIsSkipping] = useState(false);
    const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
    const [draggingTokenId, setDraggingTokenId] = useState<string | null>(null);
    const tokenElementsRef = useRef(new Map<string, HTMLDivElement>());
    const placedTokensRef = useRef<SentenceScrambleState["placedTokens"]>([]);
    const suppressSelectionClickRef = useRef(false);
    const [scramble, dispatch] = useReducer(
        reduceSentenceScramble,
        undefined,
        () => createSentenceScrambleState(answerWords, taskId, variation),
    );
    const feedback = useMemo(() => scramble.success === null
        ? null
        : {
            success: scramble.success,
            peeked: scramble.mistakeCount > 0,
            mistakeCount: scramble.mistakeCount,
        }, [scramble.mistakeCount, scramble.success]);
    const { continuePractice, isContinuing } = usePracticeContinue(feedback, onComplete);

    useEffect(() => {
        placedTokensRef.current = scramble.placedTokens;
    }, [scramble.placedTokens]);

    useEffect(() => {
        onCoachStateChange?.({
            attempt: scramble.placedTokens.map((token) => token.text).join(" "),
            revealed: scramble.phase === "feedback",
            ...(feedback ? { outcome: feedback.success ? "correct" as const : "incorrect" as const } : {}),
        });
    }, [feedback, onCoachStateChange, scramble.phase, scramble.placedTokens]);

    useEffect(() => {
        if (spokenSentence) void prefetchTTS(spokenSentence, { languageOverride: speechLanguage });
        for (const word of new Set(answerWords.map(toPracticeSpeechText))) {
            if (word) void prefetchTTS(word, { languageOverride: speechLanguage });
        }
    }, [answerWords, prefetchTTS, speechLanguage, spokenSentence]);

    useEffect(() => {
        if (scramble.phase !== "settling") return;
        if (scramble.success) {
            playSound("notification.success");
            if (spokenSentence) void playTTS(spokenSentence, { languageOverride: speechLanguage });
        } else {
            playSound("notification.warning");
        }
        const timeoutId = window.setTimeout(
            () => dispatch({ type: "show-feedback" }),
            scramble.success ? PRACTICE_RESULT_HOLD_MS : PRACTICE_ERROR_HOLD_MS,
        );
        return () => window.clearTimeout(timeoutId);
    }, [playSound, playTTS, scramble.phase, scramble.success, speechLanguage, spokenSentence]);

    useEffect(() => {
        if (!scramble.mistakeVisible) return;
        if (scramble.phase === "answering") playSound("notification.warning");
        const version = scramble.mistakeVersion;
        const timeoutId = window.setTimeout(
            () => dispatch({ type: "clear-mistake", version }),
            reduceMotion ? 160 : PRACTICE_MOTION.ui * 1000,
        );
        return () => window.clearTimeout(timeoutId);
    }, [playSound, reduceMotion, scramble.mistakeVersion, scramble.mistakeVisible, scramble.phase]);

    const handleTileClick = (tokenId: string) => {
        if (scramble.phase !== "answering") return;
        const token = scramble.remainingTokens.find((candidate) => candidate.id === tokenId);
        const expectedWord = scramble.answerWords[scramble.placedTokens.length];
        const accepted = scramble.variation === "free" || token?.text === expectedWord;
        if (accepted && token) {
            setSelectedTokenId(null);
            playSound("interaction.subtle");
            const spokenWord = toPracticeSpeechText(token.text);
            if (spokenWord) void playTTS(spokenWord, { languageOverride: speechLanguage });
        }
        dispatch({ type: "select", tokenId });
    };

    const reorderDraggedToken = (tokenId: string, point: PanInfo["point"]) => {
        const placedTokens = placedTokensRef.current;
        const fromIndex = placedTokens.findIndex((token) => token.id === tokenId);
        if (fromIndex === -1) return;

        let nearest: { index: number; centerX: number; centerY: number; height: number; distance: number } | null = null;
        for (const [index, token] of placedTokens.entries()) {
            if (token.id === tokenId) continue;
            const element = tokenElementsRef.current.get(token.id);
            if (!element) continue;
            const rect = element.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2 + window.scrollX;
            const centerY = rect.top + rect.height / 2 + window.scrollY;
            const distance = Math.hypot(point.x - centerX, (point.y - centerY) * 1.35);
            if (!nearest || distance < nearest.distance) {
                nearest = { index, centerX, centerY, height: rect.height, distance };
            }
        }
        if (!nearest) return;

        const sameRow = Math.abs(point.y - nearest.centerY) <= nearest.height / 2;
        const placeAfter = sameRow ? point.x > nearest.centerX : point.y > nearest.centerY;
        const toIndex = nearest.index + (placeAfter ? 1 : 0);
        dispatch({ type: "move", tokenId, toIndex });
    };

    const skipAudio = async () => {
        if (!audioMode || isSkipping) return;
        setIsSkipping(true);
        stopTTS();
        try {
            await onComplete({ success: false, peeked: false, skipped: true });
        } finally {
            setIsSkipping(false);
        }
    };

    const selectedToken = scramble.placedTokens.find((token) => token.id === selectedTokenId);

    if (scramble.phase === "feedback") {
        const succeededCleanly = scramble.success && scramble.mistakeCount === 0;
        return (
            <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                className="flex h-full w-full flex-col items-center justify-center space-y-6 p-6 text-center"
            >
                <div className="flex w-full flex-1 flex-col items-center justify-center space-y-6">
                    <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${succeededCleanly ? "bg-success-soft text-success-foreground" : "bg-learning-warning-soft text-learning-warning-foreground"}`}>
                        {succeededCleanly ? "That landed" : scramble.success ? "You found it" : "Compare the sentences"}
                    </div>

                    <div className="space-y-2">
                        <div className="mb-2 text-4xl font-bold">{term.term}</div>
                        <div className="text-2xl text-muted-foreground">{meaning.translation}</div>
                    </div>

                    {scramble.success ? (
                        <Card className="w-full max-w-md bg-secondary/20 p-6">
                            <div className="text-xl italic leading-relaxed text-muted-foreground/80">
                                &quot;{sentence}&quot;
                            </div>
                            {sentenceMeaning && (
                                <div className="mt-4 border-t border-border/50 pt-4 text-sm text-muted-foreground">
                                    {sentenceMeaning}
                                </div>
                            )}
                        </Card>
                    ) : (
                        <div className="grid w-full max-w-2xl gap-3 text-left sm:grid-cols-2">
                            <Card className="border-learning-warning/35 bg-learning-warning-soft/25 p-5">
                                <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-learning-warning-foreground">
                                    Your sentence
                                </p>
                                <div className="flex min-h-12 flex-wrap items-center gap-2" aria-label="Your submitted sentence">
                                    {hasLeadingOmission && <span className="text-muted-foreground/50">…</span>}
                                    {scramble.placedTokens.length > 0 ? scramble.placedTokens.map((token, index) => {
                                        const isInCorrectPosition = token.text === answerWords[index];
                                        return (
                                            <span
                                                key={token.id}
                                                className={`rounded-lg border px-2.5 py-1.5 text-base font-semibold ${isInCorrectPosition ? "border-success/30 bg-success-soft/50 text-success-foreground" : "border-learning-warning/40 bg-background text-learning-warning-foreground"}`}
                                            >
                                                {token.text}
                                            </span>
                                        );
                                    }) : (
                                        <span className="text-sm text-muted-foreground">No sentence submitted.</span>
                                    )}
                                    {hasTrailingOmission && <span className="text-muted-foreground/50">…</span>}
                                </div>
                            </Card>

                            <Card className="border-success/30 bg-success-soft/25 p-5">
                                <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-success-foreground">
                                    Correct sentence
                                </p>
                                <div className="flex min-h-12 flex-wrap items-center gap-2" aria-label="Correct sentence">
                                    {hasLeadingOmission && <span className="text-muted-foreground/50">…</span>}
                                    {answerWords.map((word, index) => (
                                        <span key={`${word}:${index}`} className="rounded-lg border border-success/25 bg-background px-2.5 py-1.5 text-base font-semibold text-foreground">
                                            {word}
                                        </span>
                                    ))}
                                    {hasTrailingOmission && <span className="text-muted-foreground/50">…</span>}
                                </div>
                            </Card>

                            {sentenceMeaning && (
                                <div className="rounded-xl border border-border/60 bg-secondary/20 px-5 py-3 text-center text-sm italic text-muted-foreground sm:col-span-2">
                                    {sentenceMeaning}
                                </div>
                            )}
                        </div>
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
            className="flex min-h-full w-full flex-col justify-center gap-8 py-6"
        >
            <LayoutGroup id={`sentence-${taskId}`}>
            <div className="space-y-4">
                <div className="flex min-h-10 items-center justify-between gap-4 pb-2">
                    <div className="space-y-2">
                        <p className="text-sm font-semibold text-foreground">
                            {variation === "free"
                                ? audioMode
                                    ? "Listen and build the sentence. You can move or remove any word before checking."
                                    : "Build the sentence. You can move or remove any word before checking."
                                : audioMode
                                    ? "Listen, then choose the words in the correct order."
                                    : "Choose the words in the correct order."}
                        </p>
                        {variation === "free" && (
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                                <MoveHorizontal className="size-3.5" /> Editable sentence
                            </div>
                        )}
                    </div>
                    {variation === "guided" && (
                        <div className="shrink-0 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary" role="status" aria-live="polite">
                            <span className="inline-grid min-w-4 overflow-hidden align-middle">
                                <AnimatePresence initial={false} mode="popLayout">
                                    <motion.span
                                        key={Math.max(0, scramble.maxMistakes - scramble.mistakeCount)}
                                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-45%)" }}
                                        animate={{ opacity: 1, transform: "translateY(0%)" }}
                                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(45%)" }}
                                        transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                                    >
                                        {Math.max(0, scramble.maxMistakes - scramble.mistakeCount)}
                                    </motion.span>
                                </AnimatePresence>
                            </span>{" "}
                            {Math.max(0, scramble.maxMistakes - scramble.mistakeCount) === 1 ? "attempt" : "attempts"} remaining
                        </div>
                    )}
                </div>

                <div>
                    {audioMode && (
                        <div className="mb-4 flex justify-center">
                            <Button
                                type="button"
                                size="lg"
                                className="h-14 overflow-visible rounded-full px-6"
                                onClick={() => currentTTSText === spokenSentence && isTTSPlaying ? stopTTS() : void playTTS(spokenSentence, { languageOverride: speechLanguage })}
                                disabled={isTTSLoading && currentTTSText !== spokenSentence}
                            >
                                <PracticeAudioIcon
                                    loading={currentTTSText === spokenSentence && isTTSLoading}
                                    playing={currentTTSText === spokenSentence && isTTSPlaying}
                                />
                                {currentTTSText === spokenSentence && isTTSPlaying ? "Stop" : "Hear sentence"}
                            </Button>
                        </div>
                    )}
                    <Card className={`relative flex h-60 flex-wrap content-center justify-center gap-2 overflow-y-auto border-2 p-6 transition-[background-color,border-color,box-shadow] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] ${scramble.phase === "settling" && scramble.success ? "border-success/50 bg-success-soft/35 shadow-[0_12px_36px_-24px_var(--success)]" : "bg-secondary/10"}`}>
                        {variation === "free" && scramble.phase === "answering" && (
                            <p className="absolute inset-x-5 top-4 text-center text-xs font-medium text-muted-foreground" role="status" aria-live="polite">
                                {selectedToken
                                    ? `Drag “${selectedToken.text}” between the other words. It will snap into place.`
                                    : scramble.placedTokens.length > 0
                                        ? "Tap a placed word to rearrange the sentence, or use × to remove it."
                                        : "Tap a word below to add it to your sentence."}
                            </p>
                        )}
                        <AnimatePresence initial={false}>
                            {scramble.phase === "settling" && scramble.success && (
                                <motion.div
                                    role="status"
                                    aria-live="polite"
                                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(4px) scale(0.96)" }}
                                    animate={{ opacity: 1, transform: "translateY(0px) scale(1)" }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: PRACTICE_MOTION.ui, ease: PRACTICE_MOTION.easeOut }}
                                    className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-xs font-bold text-background shadow-sm"
                                >
                                    <Check className="size-3.5" /> Complete
                                </motion.div>
                            )}
                        </AnimatePresence>
                        <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-3">
                            {hasLeadingOmission && <span className="mx-1 text-lg opacity-20">…</span>}

                            {scramble.placedTokens.map((token, index) => {
                                const selected = token.id === selectedTokenId;
                                const editing = selectedTokenId !== null;
                                const dragging = token.id === draggingTokenId;
                                const wiggleDirection = index % 2 === 0 ? 1 : -1;
                                return (
                                    <motion.div
                                        key={token.id}
                                        ref={(element) => {
                                            if (element) tokenElementsRef.current.set(token.id, element);
                                            else tokenElementsRef.current.delete(token.id);
                                        }}
                                        layoutId={`sentence-token-${token.id}`}
                                        layout={reduceMotion ? false : true}
                                        drag={selected ? true : false}
                                        dragElastic={0.08}
                                        dragMomentum={false}
                                        dragSnapToOrigin
                                        onDragStart={() => {
                                            suppressSelectionClickRef.current = false;
                                            setDraggingTokenId(token.id);
                                            playSound("interaction.subtle");
                                        }}
                                        onDrag={(_, info) => {
                                            if (Math.abs(info.offset.x) + Math.abs(info.offset.y) > 5) {
                                                suppressSelectionClickRef.current = true;
                                            }
                                            reorderDraggedToken(token.id, info.point);
                                        }}
                                        onDragEnd={() => {
                                            const moved = suppressSelectionClickRef.current;
                                            setDraggingTokenId(null);
                                            setSelectedTokenId(null);
                                            if (moved) playSound("interaction.subtle");
                                            window.setTimeout(() => {
                                                suppressSelectionClickRef.current = false;
                                            }, 0);
                                        }}
                                        whileDrag={reduceMotion ? undefined : { scale: 1.07, zIndex: 20 }}
                                        initial={false}
                                        animate={{ zIndex: dragging ? 20 : selected ? 10 : 1 }}
                                        transition={reduceMotion ? { duration: 0 } : PRACTICE_MOTION.layoutSpring}
                                        className={`relative inline-flex select-none ${selected ? "touch-none cursor-grab active:cursor-grabbing" : "touch-manipulation"}`}
                                    >
                                        <motion.div
                                            animate={editing && !dragging && !reduceMotion
                                                ? { rotate: [0, 0.65 * wiggleDirection, -0.65 * wiggleDirection, 0] }
                                                : { rotate: 0 }}
                                            transition={editing && !dragging && !reduceMotion
                                                ? {
                                                    duration: 0.5,
                                                    ease: [0.83, 0, 0.17, 1],
                                                    repeat: Number.POSITIVE_INFINITY,
                                                    delay: index * 0.035,
                                                }
                                                : { duration: reduceMotion ? 0 : PRACTICE_MOTION.fast }}
                                            className={`inline-flex overflow-hidden rounded-xl bg-primary shadow-md transition-[outline-color,box-shadow] duration-[var(--duration-fast)] ${selected ? "outline outline-2 outline-offset-4 outline-primary/45 shadow-lg" : editing ? "outline outline-1 outline-offset-2 outline-primary/15" : ""}`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (suppressSelectionClickRef.current) {
                                                        suppressSelectionClickRef.current = false;
                                                        return;
                                                    }
                                                    if (variation !== "free" || scramble.phase !== "answering") return;
                                                    playSound("interaction.subtle");
                                                    setSelectedTokenId((current) => current === token.id ? null : token.id);
                                                }}
                                                onKeyDown={(event) => {
                                                    if (!selected || variation !== "free" || scramble.phase !== "answering") return;
                                                    if (event.key === "ArrowLeft" && index > 0) {
                                                        event.preventDefault();
                                                        dispatch({ type: "move", tokenId: token.id, toIndex: index - 1 });
                                                        playSound("interaction.subtle");
                                                    }
                                                    if (event.key === "ArrowRight" && index < scramble.placedTokens.length - 1) {
                                                        event.preventDefault();
                                                        dispatch({ type: "move", tokenId: token.id, toIndex: index + 2 });
                                                        playSound("interaction.subtle");
                                                    }
                                                }}
                                                disabled={variation !== "free" || scramble.phase !== "answering"}
                                                aria-label={variation === "free" ? selected ? `Drag ${token.text} to reorder it` : `Select ${token.text} to reorder it` : undefined}
                                                aria-pressed={variation === "free" ? selected : undefined}
                                                className="px-3 py-1 text-lg font-bold text-primary-foreground disabled:cursor-default"
                                            >
                                                {token.text}
                                            </button>
                                            {variation === "free" && scramble.phase === "answering" && (
                                                <button
                                                    type="button"
                                                    onPointerDown={(event) => event.stopPropagation()}
                                                    onClick={() => {
                                                        playSound("interaction.subtle");
                                                        dispatch({ type: "remove", tokenId: token.id });
                                                        if (selected) setSelectedTokenId(null);
                                                    }}
                                                    aria-label={`Remove ${token.text}`}
                                                    className="flex w-8 shrink-0 items-center justify-center border-l border-primary-foreground/20 text-primary-foreground/70 transition-colors duration-[var(--duration-fast)] hover:bg-primary-foreground/15 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-foreground/70"
                                                >
                                                    <X className="size-3.5" />
                                                </button>
                                            )}
                                        </motion.div>
                                    </motion.div>
                                );
                            })}

                            {scramble.phase === "answering" && scramble.remainingTokens.length > 0 && scramble.placedTokens.length === 0 && (
                                <div aria-hidden="true" className="flex h-10 min-w-24 items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/30 px-4 text-xs font-medium text-muted-foreground/60">
                                    Start here
                                </div>
                            )}

                            {variation === "guided" && scramble.phase === "answering" && scramble.remainingTokens.length > 0 && scramble.placedTokens.length > 0 && (
                                <div aria-hidden="true" className="h-9 w-16 rounded-xl border-2 border-dashed border-muted-foreground/30" />
                            )}

                            {hasTrailingOmission && <span className="mx-1 text-lg opacity-20">…</span>}
                        </div>
                    </Card>

                    {sentenceMeaning && (
                        <div className="mt-3 rounded-xl border border-primary/20 bg-primary/10 px-5 py-3 text-center">
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary/70">Meaning</p>
                            <p className="mt-1 text-sm italic leading-relaxed text-primary">{sentenceMeaning}</p>
                        </div>
                    )}
                </div>
            </div>

            <div className="min-h-32">
                {variation === "free" && scramble.remainingTokens.length > 0 && (
                    <p className="mb-3 text-center text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Words to use</p>
                )}
                <div className="flex flex-wrap justify-center gap-3" aria-label="Available words">
                    {scramble.remainingTokens.map((token) => {
                        const rejected = scramble.mistakeVisible && scramble.rejectedTokenId === token.id;
                        return (
                        <motion.div
                            key={`${token.id}:${rejected ? scramble.mistakeVersion : 0}`}
                            layoutId={`sentence-token-${token.id}`}
                            layout={reduceMotion ? false : true}
                            initial={false}
                            animate={reduceMotion || !rejected
                                ? { transform: "translateX(0px)" }
                                : { transform: ["translateX(0px)", "translateX(-4px)", "translateX(4px)", "translateX(0px)"] }}
                            transition={rejected
                                ? { duration: PRACTICE_MOTION.ui, ease: PRACTICE_MOTION.easeOut }
                                : reduceMotion ? { duration: 0 } : PRACTICE_MOTION.layoutSpring}
                        >
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleTileClick(token.id)}
                                disabled={scramble.phase !== "answering"}
                                className={`h-auto rounded-2xl border-b-4 bg-card px-4 py-3 text-lg font-semibold shadow-md hover:bg-accent disabled:opacity-100 ${rejected ? "border-learning-warning/70 bg-learning-warning-soft text-learning-warning-foreground" : ""}`}
                            >
                                {token.text}
                            </Button>
                        </motion.div>
                    );})}
                </div>
            </div>

            <div className="flex flex-col items-center justify-center gap-3">
                {variation === "free" && (
                    <Button
                        className="h-12 min-w-52 rounded-xl px-8 font-semibold"
                        onClick={() => {
                            setSelectedTokenId(null);
                            dispatch({ type: "check" });
                        }}
                        disabled={scramble.phase !== "answering" || scramble.remainingTokens.length > 0}
                    >
                        Check sentence
                    </Button>
                )}
                <Button
                    variant="outline"
                    className="h-11 rounded-xl border-border/70 px-6 font-medium text-muted-foreground shadow-none"
                    onClick={() => {
                        playSound("overlay.expand");
                        setSelectedTokenId(null);
                        dispatch({ type: "give-up" });
                    }}
                    disabled={scramble.phase !== "answering"}
                >
                    <RotateCcw className="size-4" />
                    Show sentence
                </Button>
                {audioMode && (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => void skipAudio()}
                        disabled={isSkipping}
                        className="text-muted-foreground"
                    >
                        {isSkipping ? "Moving on…" : "Skip audio"}
                    </Button>
                )}
            </div>
            </LayoutGroup>
        </motion.div>
    );
}
