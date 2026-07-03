"use client";

import type { Term } from "@/types";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CheckCircle2, TrendingUp, AlertCircle, RotateCcw, Home } from "lucide-react";
import { useRouter } from "next/navigation";

interface SummaryCardProps {
    terms: Term[];
    promotedIds: string[];
    toughIds: string[];
    onRestart: () => void;
}

export function SummaryCard({ terms, promotedIds, toughIds, onRestart }: SummaryCardProps) {
    const router = useRouter();

    const promotedTerms = terms.filter(t => promotedIds.includes(t.id));
    const toughTerms = terms.filter(t => toughIds.includes(t.id));

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col space-y-8 p-4 pb-24 w-full"
        >
            <div className="text-center space-y-2">
                <div className="flex justify-center mb-4">
                    <div className="bg-emerald-500/10 p-4 rounded-full">
                        <CheckCircle2 className="h-12 w-12 text-emerald-500" />
                    </div>
                </div>
                <h1 className="text-3xl font-extrabold tracking-tight">Session Complete!</h1>
                <p className="text-muted-foreground">You&apos;ve strengthened your memory today.</p>
            </div>

            <div className="grid gap-4">
                {promotedTerms.length > 0 && (
                    <Card className="p-4 border-emerald-500/20 bg-emerald-500/5">
                        <div className="flex items-center gap-2 text-emerald-600 font-bold mb-3">
                            <TrendingUp className="h-4 w-4" />
                            <span>Words Promoted</span>
                            <span className="ml-auto bg-emerald-500 text-white text-xs px-2 py-0.5 rounded-full">
                                +{promotedTerms.length}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {promotedTerms.map(t => (
                                <span key={t.id} className="text-sm bg-white/50 px-2 py-1 rounded shadow-sm flex items-center gap-1">
                                    {t.term} <span className="text-[10px] text-emerald-500 font-bold">L{t.status}→{t.status + 1}</span>
                                </span>
                            ))}
                        </div>
                    </Card>
                )}

                {toughTerms.length > 0 && (
                    <Card className="p-4 border-amber-500/20 bg-amber-500/5">
                        <div className="flex items-center gap-2 text-amber-600 font-bold mb-3">
                            <AlertCircle className="h-4 w-4" />
                            <span>Tough Ones</span>
                            <span className="ml-auto bg-amber-500 text-white text-xs px-2 py-0.5 rounded-full">
                                {toughTerms.length}
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {toughTerms.map(t => (
                                <span key={t.id} className="text-sm bg-white/50 px-2 py-1 rounded shadow-sm">
                                    {t.term}
                                </span>
                            ))}
                        </div>
                        <p className="text-xs text-amber-600/70 mt-3 italic">Want to see these {toughTerms.length} again?</p>
                    </Card>
                )}
            </div>

            <div className="flex flex-col gap-3">
                <Button
                    size="lg"
                    className="h-14 rounded-2xl text-lg font-bold"
                    onClick={() => router.push("/")}
                >
                    <Home className="mr-2 h-5 w-5" />
                    Back to Library
                </Button>
                <Button
                    variant="outline"
                    size="lg"
                    className="h-14 rounded-2xl text-lg font-bold border-2"
                    onClick={onRestart}
                >
                    <RotateCcw className="mr-2 h-5 w-5" />
                    Practice Again
                </Button>
            </div>
        </motion.div>
    );
}
