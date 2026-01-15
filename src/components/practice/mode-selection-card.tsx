"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Clock, Sparkles, Dices, ChevronLeft, ChevronRight } from "lucide-react";
import { PRACTICE_MODES, PracticeMode } from "@/constants/practice-config";

interface ModeSelectionCardProps {
    onSelectMode: (termCount: number, mode: PracticeMode) => void;
}

const MODES = [
    {
        key: PRACTICE_MODES.SMART,
        label: "Smart",
        icon: Brain,
        description: "Balanced SRS algorithm optimized for retention"
    },
    {
        key: PRACTICE_MODES.NEWEST,
        label: "Newest",
        icon: Clock,
        description: "Focus on your most recently added terms"
    },
    {
        key: PRACTICE_MODES.HARDEST,
        label: "Hardest",
        icon: Sparkles,
        description: "Target the terms you struggle with most"
    },
    {
        key: PRACTICE_MODES.RANDOM,
        label: "Random",
        icon: Dices,
        description: "A pure shuffle for variety and surprise"
    },
] as const;

const DURATIONS = [
    { key: "short" as const, label: "Short", termCount: 5, tasks: 10, time: "~5 min" },
    { key: "long" as const, label: "Long", termCount: 10, tasks: 20, time: "~10 min" },
];

type Duration = "short" | "long";

export function ModeSelectionCard({ onSelectMode }: ModeSelectionCardProps) {
    const [activeIndex, setActiveIndex] = useState(0);
    const [duration, setDuration] = useState<Duration>("short");

    const currentMode = MODES[activeIndex];
    const currentDuration = DURATIONS.find(d => d.key === duration)!;

    const goToPrev = () => setActiveIndex(prev => Math.max(0, prev - 1));
    const goToNext = () => setActiveIndex(prev => Math.min(MODES.length - 1, prev + 1));

    const handleStart = () => {
        onSelectMode(currentDuration.termCount, currentMode.key);
    };

    return (
        <div className="flex flex-col h-full w-full max-w-lg mx-auto overflow-hidden">
            {/* Zone 1: Mode Carousel */}
            <div className="flex-1 flex flex-col items-center justify-center pt-8 pb-4 overflow-hidden">
                <motion.h1
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl font-bold tracking-tight mb-2"
                >
                    Practice Mode
                </motion.h1>
                <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.1 }}
                    className="text-muted-foreground text-sm mb-8"
                >
                    Select your focus
                </motion.p>

                {/* Carousel with Navigation */}
                <div className="relative w-full flex items-center justify-center px-12 overflow-hidden">
                    {/* Left Arrow */}
                    <button
                        onClick={goToPrev}
                        disabled={activeIndex === 0}
                        className={`absolute left-4 z-10 p-2 rounded-full border border-neutral-800 transition-all ${activeIndex === 0
                            ? 'opacity-20 cursor-not-allowed'
                            : 'opacity-60 hover:opacity-100 hover:bg-white hover:text-black hover:border-white'
                            }`}
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>

                    {/* Cards Container */}
                    <div className="relative w-[280px] h-[340px] flex items-center justify-center">
                        {/* Active Card */}
                        <AnimatePresence mode="popLayout">
                            <motion.div
                                key={currentMode.key}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                transition={{ duration: 0.15 }}
                                className="absolute w-[260px] h-[320px] rounded-2xl p-6
                                    flex flex-col items-center justify-center text-center
                                    bg-white dark:bg-white
                                    border border-neutral-200 dark:border-transparent
                                    z-20"
                            >
                                {(() => {
                                    const Icon = currentMode.icon;
                                    return (
                                        <>
                                            <div className="w-20 h-20 rounded-xl bg-black flex items-center justify-center mb-6">
                                                <Icon className="w-10 h-10 text-white" strokeWidth={1.5} />
                                            </div>
                                            <h2 className="text-2xl font-bold text-black mb-3">
                                                {currentMode.label}
                                            </h2>
                                            <p className="text-sm text-neutral-500 leading-relaxed">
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
                        disabled={activeIndex === MODES.length - 1}
                        className={`absolute right-4 z-10 p-2 rounded-full border border-neutral-800 transition-all ${activeIndex === MODES.length - 1
                            ? 'opacity-20 cursor-not-allowed'
                            : 'opacity-60 hover:opacity-100 hover:bg-white hover:text-black hover:border-white'
                            }`}
                    >
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>

                {/* Carousel Dots */}
                <div className="flex gap-2 mt-6">
                    {MODES.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => setActiveIndex(index)}
                            className={`h-1.5 rounded-full transition-all duration-200 ${index === activeIndex
                                ? 'w-6 bg-black dark:bg-white'
                                : 'w-1.5 bg-neutral-300 dark:bg-neutral-700 hover:bg-neutral-400 dark:hover:bg-neutral-500'
                                }`}
                        />
                    ))}
                </div>
            </div>

            {/* Zone 2: Duration Toggle */}
            <div className="py-6 flex justify-center">
                <div className="inline-flex p-1 rounded-full border border-neutral-300 dark:border-white/20 bg-neutral-100 dark:bg-black">
                    {DURATIONS.map((d) => (
                        <button
                            key={d.key}
                            onClick={() => setDuration(d.key)}
                            className="relative px-6 py-2.5 rounded-full text-sm font-medium"
                        >
                            {duration === d.key && (
                                <motion.div
                                    layoutId="duration-pill"
                                    className="absolute inset-0 bg-white rounded-full"
                                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                                />
                            )}
                            <span className={`relative z-10 ${duration === d.key ? 'text-black' : 'text-neutral-500 dark:text-neutral-500'}`}>
                                {d.label}
                            </span>
                            <span className={`relative z-10 ml-2 font-normal ${duration === d.key ? 'text-black' : 'text-neutral-400 dark:text-neutral-500'}`}>
                                {d.time}
                            </span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Zone 3: Action Button */}
            <div className="pb-24 px-6">
                <button
                    onClick={handleStart}
                    className="w-full py-4 bg-black dark:bg-white text-white dark:text-black text-lg font-semibold rounded-2xl
                        hover:bg-neutral-800 dark:hover:bg-neutral-200 active:bg-neutral-700 dark:active:bg-neutral-300 transition-colors"
                >
                    Start {currentDuration.label} Session
                </button>
                <p className="text-center text-xs text-muted-foreground mt-4">
                    {currentDuration.termCount} terms • {currentDuration.tasks} tasks
                </p>
            </div>
        </div>
    );
}
