"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Loader2, Volume2, VolumeX } from "lucide-react";

import { PRACTICE_MOTION } from "./practice-motion";

interface PracticeAudioIconProps {
    loading: boolean;
    playing: boolean;
    size?: "sm" | "lg";
}

export function PracticeAudioIcon({ loading, playing, size = "sm" }: PracticeAudioIconProps) {
    const reduceMotion = useReducedMotion();
    const iconClassName = size === "lg" ? "size-7" : "size-5";
    const state = loading ? "loading" : playing ? "playing" : "idle";

    return (
        <span className="relative inline-grid shrink-0 place-items-center" aria-hidden="true">
            {playing && !reduceMotion && (
                <motion.span
                    key="playback-pulse"
                    className="pointer-events-none absolute size-10 rounded-full border border-current/35"
                    initial={{ opacity: 0.45, transform: "scale(0.78)" }}
                    animate={{ opacity: 0, transform: "scale(1.35)" }}
                    transition={{ duration: PRACTICE_MOTION.surface, ease: PRACTICE_MOTION.easeOut }}
                />
            )}
            <AnimatePresence initial={false} mode="wait">
                <motion.span
                    key={state}
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                    animate={{ opacity: 1, transform: "scale(1)" }}
                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                    transition={{ duration: PRACTICE_MOTION.fast, ease: PRACTICE_MOTION.easeOut }}
                    className="inline-grid place-items-center"
                >
                    {loading ? (
                        <Loader2 className={`${iconClassName} animate-spin motion-reduce:animate-none`} />
                    ) : playing ? (
                        <VolumeX className={iconClassName} />
                    ) : (
                        <Volume2 className={iconClassName} />
                    )}
                </motion.span>
            </AnimatePresence>
        </span>
    );
}
