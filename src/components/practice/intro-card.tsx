"use client";

import type { Term } from "@/types";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

interface IntroCardProps {
    terms: Term[];
    onStart: () => void;
}

export function IntroCard({ terms, onStart }: IntroCardProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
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
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.05 }}
                        className="px-3 py-1 bg-secondary rounded-full text-sm font-medium"
                    >
                        {t.term}
                    </motion.span>
                ))}
            </div>

            <button
                onClick={onStart}
                className="w-full max-w-sm h-14 bg-primary text-primary-foreground rounded-2xl text-xl font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-transform active:scale-95"
            >
                Let&apos;s Go
            </button>
        </motion.div>
    );
}
