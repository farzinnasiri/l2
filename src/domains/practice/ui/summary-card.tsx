"use client";

import type { Term } from "@/domains/vocabulary/model";
import type { PracticeTermResult } from "@/domains/practice/client/contracts";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, TrendingUp, AlertCircle, RotateCcw, Library, Home } from "lucide-react";
import { useRouter } from "next/navigation";
import { PRACTICE_MOTION } from "./practice-motion";

interface SummaryCardProps {
    terms: Term[];
    results: PracticeTermResult[];
    onRestart: () => void;
}

export function SummaryCard({ terms, results, onRestart }: SummaryCardProps) {
    const router = useRouter();
    const reduceMotion = useReducedMotion();

    const termsById = new Map<string, Term>(terms.map((term) => [term.id, term]));
    const promotedResults = results.filter((result) => result.promoted);
    const needsReviewResults = results.filter((result) => result.needsReview);

    return (
        <motion.div
            initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(12px)", opacity: 0 }}
            animate={{ transform: "translateY(0px)", opacity: 1 }}
            transition={{ duration: PRACTICE_MOTION.surface, ease: PRACTICE_MOTION.easeOut }}
            className="mx-auto flex h-full min-h-0 w-full max-w-xl flex-col justify-center gap-3 overflow-hidden px-1 pb-[calc(6.75rem+env(safe-area-inset-bottom))] pt-2 sm:gap-5 sm:px-4"
        >
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.2 }}
                className="space-y-1.5 text-center"
            >
                <div className="mb-2 flex justify-center sm:mb-4">
                    <motion.div
                        initial={reduceMotion ? { opacity: 0 } : { transform: "scale(0.92) rotate(-5deg)", opacity: 0 }}
                        animate={{ transform: "scale(1) rotate(0deg)", opacity: 1 }}
                        transition={{ duration: 0.34, delay: 0.05, ease: PRACTICE_MOTION.easeOut }}
                        className="relative rounded-full bg-success-soft p-3 sm:p-4"
                    >
                        {!reduceMotion && (
                            <motion.span
                                aria-hidden="true"
                                className="absolute inset-0 rounded-full border border-success/35"
                                initial={{ transform: "scale(0.9)", opacity: 0.7 }}
                                animate={{ transform: "scale(1.55)", opacity: 0 }}
                                transition={{ duration: 0.55, delay: 0.16, ease: PRACTICE_MOTION.easeOut }}
                            />
                        )}
                        <CheckCircle2 className="h-10 w-10 text-success sm:h-12 sm:w-12" />
                    </motion.div>
                </div>
                <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">You kept these words moving</h1>
                <p className="text-sm leading-snug text-muted-foreground sm:text-base">I&apos;ll bring them back when your memory needs them.</p>
            </motion.div>

            <motion.div
                initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(8px)", opacity: 0 }}
                animate={{ transform: "translateY(0px)", opacity: 1 }}
                transition={{ duration: 0.26, delay: 0.14, ease: PRACTICE_MOTION.easeOut }}
                className="grid gap-2 sm:gap-3"
            >
                {promotedResults.length > 0 && (
                    <Card className="gap-0 border-success/20 bg-success-soft/50 p-3 sm:p-4">
                        <div className="mb-3 flex items-center gap-2 font-bold text-success-foreground">
                            <TrendingUp className="h-4 w-4" />
                            <span>Moved forward</span>
                            <span className="ml-auto rounded-full bg-success px-2 py-0.5 text-xs text-background">
                                +{promotedResults.length}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {promotedResults.map((result) => {
                                const term = termsById.get(result.termId);
                                if (!term) return null;
                                return (
                                    <span key={result.termId} className="flex items-center gap-1 rounded bg-card/70 px-2 py-1 text-sm shadow-sm">
                                        {term.term} <span className="text-[11px] font-bold text-success-foreground">L{result.previousLevel}→{result.nextLevel}</span>
                                    </span>
                                );
                            })}
                        </div>
                    </Card>
                )}

                {needsReviewResults.length > 0 && (
                    <Card className="gap-0 border-learning-warning/20 bg-learning-warning-soft/50 p-3 sm:p-4">
                        <div className="mb-3 flex items-center gap-2 font-bold text-learning-warning-foreground">
                            <AlertCircle className="h-4 w-4" />
                            <span>Keeping close</span>
                            <span className="ml-auto rounded-full bg-learning-warning px-2 py-0.5 text-xs text-background">
                                {needsReviewResults.length}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {needsReviewResults.map((result) => {
                                const term = termsById.get(result.termId);
                                return term ? (
                                    <span key={result.termId} className="rounded bg-card/70 px-2 py-1 text-sm shadow-sm">
                                        {term.term}
                                    </span>
                                ) : null;
                            })}
                        </div>
                        <p className="mt-3 text-xs italic text-learning-warning-foreground/75">These will return sooner, while they are still useful to revisit.</p>
                    </Card>
                )}
            </motion.div>

            <motion.div
                initial={reduceMotion ? { opacity: 0 } : { transform: "translateY(8px)", opacity: 0 }}
                animate={{ transform: "translateY(0px)", opacity: 1 }}
                transition={{ duration: 0.24, delay: 0.2, ease: PRACTICE_MOTION.easeOut }}
                className="grid grid-cols-2 gap-3"
            >
                <Button
                    size="lg"
                    className="col-span-2 h-12 rounded-2xl text-base font-bold sm:h-14 sm:text-lg"
                    onClick={() => router.push("/home")}
                >
                    <Home className="mr-2 h-5 w-5" />
                    Back to Home
                </Button>
                <Button
                    variant="outline"
                    size="lg"
                    className="h-12 min-w-0 whitespace-normal rounded-2xl border-2 px-3 text-sm font-bold sm:h-14 sm:text-base"
                    onClick={() => router.push("/library")}
                >
                    <Library className="h-4 w-4 shrink-0 sm:mr-1 sm:h-5 sm:w-5" />
                    Back to Library
                </Button>
                <Button
                    variant="outline"
                    size="lg"
                    className="h-12 min-w-0 whitespace-normal rounded-2xl border-2 px-3 text-sm font-bold sm:h-14 sm:text-base"
                    onClick={onRestart}
                >
                    <RotateCcw className="h-4 w-4 shrink-0 sm:mr-1 sm:h-5 sm:w-5" />
                    Practice Again
                </Button>
            </motion.div>
        </motion.div>
    );
}
