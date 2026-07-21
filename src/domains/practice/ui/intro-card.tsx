"use client";

import type { Term } from "@/domains/vocabulary/model";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";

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
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-center justify-center space-y-8 p-6 text-center w-full"
        >
            <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight">Today&apos;s Focus</h1>
                <p className="text-muted-foreground text-lg">
                    Ready to master <span className="text-primary font-semibold">{terms.length} terms</span>?
                </p>
            </div>

            <div className="w-full max-w-sm flex flex-wrap justify-center gap-2">
                {terms.slice(0, 10).map((t, i) => (
                    <motion.span
                        key={t.id}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: "scale(0.96)" }}
                        animate={{ opacity: 1, transform: "scale(1)" }}
                        transition={{ duration: 0.16, delay: reduceMotion ? 0 : i * 0.03, ease: [0.22, 1, 0.36, 1] }}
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
                Start Practice
            </Button>
        </motion.div>
    );
}
