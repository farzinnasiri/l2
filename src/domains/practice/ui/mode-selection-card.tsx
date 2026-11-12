"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PracticeMode, PracticeScope } from "@/domains/practice/config";
import { Button } from "@/components/ui/button";
import { cn, formatCount } from "@/lib/utils";
import { SURFACE_CARD } from "@/constants/ui";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { PRACTICE_MODE_OPTIONS } from "@/domains/practice/ui/practice-mode-options";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { PRACTICE_MOTION } from "./practice-motion";

interface ModeSelectionCardProps {
    onSelectMode: (termCount: number, mode: PracticeMode, scope: PracticeScope) => void;
    everydayEnabled: boolean;
}

const DURATIONS = [
    { key: "short" as const, label: "Short", termCount: 5, tasks: 10, time: "~5 min" },
    { key: "long" as const, label: "Long", termCount: 10, tasks: 20, time: "~10 min" },
];

type Duration = "short" | "long";

export function ModeSelectionCard({ onSelectMode, everydayEnabled }: ModeSelectionCardProps) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [duration, setDuration] = useState<Duration>("short");
    const { playSound } = useSoundEffects();
    const reduceMotion = useReducedMotion();

    const modes = useMemo(
        () => everydayEnabled
            ? PRACTICE_MODE_OPTIONS
            : PRACTICE_MODE_OPTIONS.filter((option) => option.scope === "all"),
        [everydayEnabled],
    );
    const resolvedActiveIndex = Math.min(activeIndex, modes.length - 1);
    const currentMode = modes[resolvedActiveIndex];
    const currentDuration = DURATIONS.find(d => d.key === duration)!;

    useEffect(() => {
        setActiveIndex((index) => Math.min(index, modes.length - 1));
    }, [modes.length]);

    const goToPrev = () => {
        playSound("navigation.backward");
        setActiveIndex(prev => Math.max(0, prev - 1));
    };
    const goToNext = () => {
        playSound("navigation.forward");
        setActiveIndex(prev => Math.min(modes.length - 1, prev + 1));
    };

    const handleStart = () => {
        onSelectMode(currentDuration.termCount, currentMode.mode, currentMode.scope);
    };

    return (
        <div className="flex h-full w-full max-w-lg flex-col overflow-hidden mx-auto">
            {/* Zone 1: Mode Carousel */}
            <div className="flex-1 flex flex-col items-center justify-center pt-8 pb-4 overflow-hidden">
                <motion.h1
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(-8px)" }}
                    animate={{ opacity: 1, transform: "translateY(0px)" }}
                    transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                    className="mb-2 text-3xl font-bold tracking-tight"
                >
                    Practice
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="mb-8 text-sm font-medium text-muted-foreground"
                >
                    <AdaptiveText id="practice.chooseReviewStyle" />
                </motion.p>

                {/* Carousel with Navigation */}
                <div className="relative flex w-full items-center justify-center overflow-hidden px-10 sm:px-12">
                    {/* Left Arrow */}
                    <button
                        onClick={goToPrev}
                        disabled={resolvedActiveIndex === 0}
                        aria-label="Previous practice mode"
                        className={cn(
                            "absolute left-2 z-10 flex size-11 items-center justify-center rounded-full border bg-background/80 text-foreground shadow-sm transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:left-4",
                            resolvedActiveIndex === 0
                                ? "cursor-not-allowed opacity-30"
                                : "opacity-80 hover:bg-muted hover:opacity-100"
                        )}
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>

                    {/* Cards Container */}
                    <div className="relative flex h-[340px] w-[min(280px,calc(100vw-6rem))] items-center justify-center">
                        {/* Active Card */}
                        <AnimatePresence mode="popLayout">
                            <motion.div
                                key={currentMode.key}
                                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                                animate={{ opacity: 1, transform: "scale(1)" }}
                                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                                transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                                className={cn(
                                    SURFACE_CARD,
                                    "absolute z-20 flex h-[320px] w-[min(260px,calc(100vw-7rem))] flex-col items-center justify-center p-6 text-center"
                                )}
                            >
                                {(() => {
                                    const Icon = currentMode.icon;
                                    return (
                                        <>
                                            <div className="mb-6 flex size-20 items-center justify-center rounded-2xl bg-primary">
                                                <Icon className="w-10 h-10 text-primary-foreground" strokeWidth={1.5} />
                                            </div>
                                            <h2 className="text-2xl font-bold text-foreground mb-3">
                                                {currentMode.label}
                                            </h2>
                                            <p className="text-sm text-muted-foreground leading-relaxed">
                                                {currentMode.description}
                                            </p>
                                        </>
                                    );
                                })()}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Right Arrow */}
                    <button
                        onClick={goToNext}
                        disabled={resolvedActiveIndex === modes.length - 1}
                        aria-label="Next practice mode"
                        className={cn(
                            "absolute right-2 z-10 flex size-11 items-center justify-center rounded-full border bg-background/80 text-foreground shadow-sm transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:right-4",
                            resolvedActiveIndex === modes.length - 1
                                ? "cursor-not-allowed opacity-30"
                                : "opacity-80 hover:bg-muted hover:opacity-100"
                        )}
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>

                {/* Carousel Dots */}
                <div className="flex gap-2 mt-6">
                    {modes.map((mode, index) => (
                        <button
                            key={index}
                            onClick={() => {
                                if (index !== resolvedActiveIndex) playSound("navigation.tab");
                                setActiveIndex(index);
                            }}
                            aria-label={`Select ${mode.label} practice mode`}
                            aria-current={index === resolvedActiveIndex ? "true" : undefined}
                            className="flex size-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                            <span
                                className={cn(
                                    "h-1.5 w-6 rounded-full transition-[background-color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] motion-reduce:transition-none",
                                    index === resolvedActiveIndex
                                        ? "scale-x-100 bg-primary"
                                        : "scale-x-25 bg-muted-foreground/30 hover:bg-muted-foreground/50"
                                )}
                            />
                        </button>
                    ))}
                </div>
            </div>

            {/* Zone 2: Duration Toggle */}
            <div className="py-6 flex justify-center">
                <div className="inline-flex rounded-full border border-border/60 bg-background/90 p-1 shadow-sm">
                    {DURATIONS.map((d) => (
                        <button
                            key={d.key}
                            onClick={() => {
                                if (d.key !== duration) playSound("interaction.toggle");
                                setDuration(d.key);
                            }}
                            aria-pressed={duration === d.key}
                            className="relative rounded-full px-6 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                            {duration === d.key && (
                                <motion.div
                                    layoutId="duration-pill"
                                    className="absolute inset-0 rounded-full bg-primary shadow-sm"
                                    transition={reduceMotion ? { duration: 0 } : PRACTICE_MOTION.layoutSpring}
                                />
                            )}
                            <span className={cn("relative z-10", duration === d.key ? "text-primary-foreground" : "text-muted-foreground")}>
                                {d.label}
                            </span>
                            <span className={cn("relative z-10 ml-2 font-normal", duration === d.key ? "text-primary-foreground/80" : "text-muted-foreground")}>
                                {d.time}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Zone 3: Action Button */}
            <div className="pb-24 px-6">
                <Button
                    size="lg"
                    sound="interaction.confirm"
                    onClick={handleStart}
                    className="h-14 w-full rounded-full text-base font-semibold"
                >
                    Start {currentDuration.label} Session
                </Button>
                <p className="text-center text-xs text-muted-foreground mt-4">
                    {formatCount(currentDuration.termCount, "Term")} · {formatCount(currentDuration.tasks, "task")}
                </p>
            </div>
        </div>
    );
}
