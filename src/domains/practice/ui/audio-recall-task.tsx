"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Eye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LanguageCharacterKeyboard } from "@/components/ui/language-character-keyboard";
import { matchPracticeAnswer, type AnswerMatch } from "@/domains/practice/answer-matching";
import type { PracticeTaskEvidence } from "@/domains/practice/logic";
import type { Term } from "@/domains/vocabulary/model";
import { toPracticeSpeechText } from "@/domains/practice/speech";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { useTTS } from "@/platform/audio/tts-context";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PracticeAudioIcon } from "./practice-audio-icon";
import { PRACTICE_MOTION, PRACTICE_RESULT_HOLD_MS } from "./practice-motion";
import { usePracticeContinue } from "./use-practice-continue";

interface AudioRecallTaskProps {
    audioText: string;
    term: Term;
    meaningIndex: number;
    exampleIndex: number;
    onComplete: (evidence: PracticeTaskEvidence) => Promise<void>;
    onCoachStateChange?: (state: {
        attempt?: string;
        revealed?: boolean;
        outcome?: "correct" | "incorrect";
    }) => void;
}

export function AudioRecallTask({ audioText, term, meaningIndex, exampleIndex, onComplete, onCoachStateChange }: AudioRecallTaskProps) {
    const { language } = useLanguage();
    const speechLanguage = LANGUAGES[language].label;
    const spokenAudioText = toPracticeSpeechText(audioText);
    const reduceMotion = useReducedMotion();
    const { playSound } = useSoundEffects();
    const { play, stop, prefetch, isLoading, isPlaying, currentText } = useTTS();
    const [attempt, setAttempt] = useState("");
    const [resolution, setResolution] = useState<AnswerMatch | null>(null);
    const [match, setMatch] = useState<AnswerMatch | null>(null);
    const [revealed, setRevealed] = useState(false);
    const [isSkipping, setIsSkipping] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const meaning = term.meanings[meaningIndex];
    const example = meaning.examples[exampleIndex];
    const feedback = useMemo<PracticeTaskEvidence | null>(() => match === null
        ? null
        : {
            success: match !== "incorrect",
            peeked: revealed,
            mistakeCount: match === "incorrect" ? 1 : 0,
        }, [match, revealed]);
    const { continuePractice, isContinuing } = usePracticeContinue(feedback, onComplete);
    const isThisAudio = currentText === spokenAudioText;

    useEffect(() => {
        if (spokenAudioText) void prefetch(spokenAudioText, { languageOverride: speechLanguage });
        return () => stop();
    }, [prefetch, speechLanguage, spokenAudioText, stop]);

    useEffect(() => {
        const outcome = resolution ?? match;
        onCoachStateChange?.({
            attempt,
            revealed: revealed || outcome !== null,
            ...(outcome ? { outcome: outcome === "incorrect" ? "incorrect" as const : "correct" as const } : {}),
        });
    }, [attempt, match, onCoachStateChange, resolution, revealed]);

    useEffect(() => {
        if (!resolution) return;
        const timeoutId = window.setTimeout(
            () => setMatch(resolution),
            PRACTICE_RESULT_HOLD_MS,
        );
        return () => window.clearTimeout(timeoutId);
    }, [resolution]);

    const checkAnswer = () => {
        if (!attempt.trim() || match !== null || resolution !== null) return;
        const nextMatch = matchPracticeAnswer(attempt, audioText);
        setResolution(nextMatch);
        playSound(nextMatch === "incorrect" ? "notification.warning" : "notification.success");
        if (nextMatch !== "incorrect" && spokenAudioText) void play(spokenAudioText, { languageOverride: speechLanguage });
    };

    const showAnswer = () => {
        if (match !== null || resolution !== null) return;
        setRevealed(true);
        setMatch("incorrect");
        playSound("overlay.expand");
    };

    const skipAudio = async () => {
        if (isSkipping) return;
        setIsSkipping(true);
        stop();
        try {
            await onComplete({ success: false, peeked: false, skipped: true });
        } finally {
            setIsSkipping(false);
        }
    };

    const insertCharacter = (character: string) => {
        const input = inputRef.current;
        const start = input?.selectionStart ?? attempt.length;
        const end = input?.selectionEnd ?? start;
        setAttempt(`${attempt.slice(0, start)}${character}${attempt.slice(end)}`);
        window.requestAnimationFrame(() => {
            input?.focus();
            input?.setSelectionRange(start + character.length, start + character.length);
        });
    };

    if (feedback) {
        return (
            <motion.div
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduceMotion ? 0 : PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                className="flex h-full w-full flex-col items-center justify-center gap-6 p-6 text-center"
            >
                <div className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] ${feedback.success ? "bg-success-soft text-success-foreground" : "bg-learning-warning-soft text-learning-warning-foreground"}`}>
                    {match === "exact" ? "You heard it" : match === "close" ? "Close enough" : "Here’s what was said"}
                </div>
                <div className="space-y-2">
                    <p className="text-3xl font-bold leading-tight">{audioText}</p>
                    <p className="text-lg text-muted-foreground">{example?.translation || meaning.translation}</p>
                </div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => isThisAudio && isPlaying ? stop() : void play(spokenAudioText, { languageOverride: speechLanguage })}
                    className="overflow-visible rounded-full"
                >
                    <PracticeAudioIcon
                        loading={isThisAudio && isLoading}
                        playing={isThisAudio && isPlaying}
                    />
                    {isThisAudio && isPlaying ? "Stop" : "Hear it again"}
                </Button>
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
            className="flex min-h-full w-full flex-col justify-center gap-6 py-6"
        >
            <div className="text-center">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground/40">Listen, then write it</p>
                <p className="mt-2 text-sm text-muted-foreground">Play it as many times as you need.</p>
            </div>

            <Card className="flex min-h-48 flex-col items-center justify-center gap-5 border-2 bg-card p-6 text-center shadow-sm">
                <Button
                    type="button"
                    size="lg"
                    onClick={() => isThisAudio && isPlaying ? stop() : void play(spokenAudioText, { languageOverride: speechLanguage })}
                    disabled={isLoading && !isThisAudio}
                    className="size-20 overflow-visible rounded-full p-0"
                    aria-label={isThisAudio && isPlaying ? "Stop audio" : "Play audio"}
                >
                    <PracticeAudioIcon
                        size="lg"
                        loading={isThisAudio && isLoading}
                        playing={isThisAudio && isPlaying}
                    />
                </Button>
                <span className="text-sm font-medium text-muted-foreground">Hear it</span>
            </Card>

            <form
                className="space-y-3"
                onSubmit={(event) => {
                    event.preventDefault();
                    checkAnswer();
                }}
            >
                <div className="relative">
                    <Input
                        ref={inputRef}
                        value={attempt}
                        onChange={(event) => setAttempt(event.target.value)}
                        placeholder="Type what you hear"
                        lang={language}
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        disabled={resolution !== null}
                        className={`h-14 rounded-xl px-14 text-center text-lg disabled:opacity-100 ${resolution === null ? "" : resolution === "incorrect" ? "border-learning-warning/60 bg-learning-warning-soft/30 text-learning-warning-foreground" : "border-success/60 bg-success-soft/40 text-success-foreground"}`}
                        aria-label="Type what you hear"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2">
                        <LanguageCharacterKeyboard
                            language={language}
                            disabled={resolution !== null}
                            onInsert={insertCharacter}
                            panelClassName="right-0"
                        />
                    </div>
                </div>
                <Button type="submit" className="h-12 w-full rounded-xl" disabled={!attempt.trim() || resolution !== null}>
                    Check what I heard
                </Button>
                <AnimatePresence initial={false}>
                    {resolution && (
                        <motion.p
                            role="status"
                            aria-live="polite"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                            className={`text-center text-sm font-semibold ${resolution === "incorrect" ? "text-learning-warning-foreground" : "text-success-foreground"}`}
                        >
                            {resolution === "exact" ? "That’s right" : resolution === "close" ? "Close enough" : `You heard: ${audioText}`}
                        </motion.p>
                    )}
                </AnimatePresence>
            </form>

            <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" variant="ghost" onClick={showAnswer} disabled={resolution !== null} className="text-muted-foreground">
                    <Eye className="size-4" /> Show what was said
                </Button>
                <Button type="button" variant="ghost" onClick={() => void skipAudio()} disabled={isSkipping || resolution !== null} className="text-muted-foreground">
                    {isSkipping ? "Moving on…" : "Skip audio"}
                </Button>
            </div>
        </motion.div>
    );
}
