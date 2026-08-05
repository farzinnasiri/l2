"use client";

import type { Term } from "@/domains/vocabulary/model";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { PRACTICE_MOTION } from "./practice-motion";

interface IntroCardProps {
    terms: Term[];
    onStart: () => void;
}

export function IntroCard({ terms, onStart }: IntroCardProps) {
    const reduceMotion = useReducedMotion();

    return (
        <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "translateY(12px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)" }}
            transition={{ duration: PRACTICE_MOTION.ui, ease: PRACTICE_MOTION.easeOut }}
            className="flex min-h-[calc(100dvh-7rem)] w-full flex-col items-center justify-center space-y-8 p-6 text-center"
        >
            <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight">Today&apos;s practice</h1>
                <p className="text-muted-foreground text-lg">
                    This session includes <span className="text-primary font-semibold">{terms.length} terms</span>. You&apos;ll answer recall, listening, and sentence questions.
                </p>
            </div>

            <div className="w-full max-w-sm flex flex-wrap justify-center gap-2">
                {terms.slice(0, 10).map((t, i) => (
                    <motion.span
                        key={t.id}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                        animate={{ opacity: 1, transform: "scale(1)" }}
                        transition={{ duration: PRACTICE_MOTION.fast, delay: reduceMotion ? 0 : i * 0.03, ease: PRACTICE_MOTION.easeOut }}
                        className="px-3 py-1 bg-secondary rounded-full text-sm font-medium"
                    >
                        {t.term}
                    </motion.span>
                ))}
            </div>

            <Button
                size="lg"
                onClick={onStart}
                className="h-14 w-full max-w-sm rounded-2xl text-xl font-bold shadow-lg shadow-primary/20"
            >
                Start practice
            </Button>
        </motion.div>
    );
}
