"use client";

import React from "react";
import { motion } from "framer-motion";
import { Calendar, RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StaleContentPromptProps {
    onContinue: () => void;
    onGenerateNew: () => void;
    isGenerating: boolean;
}

export function StaleContentPrompt({ onContinue, onGenerateNew, isGenerating }: StaleContentPromptProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 rounded-2xl border border-orange-500/30 bg-orange-500/5"
        >
            <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-orange-500" />
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold text-sm">You have unread content</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        Continue where you left off, or generate fresh content for today.
                    </p>

                    <div className="flex gap-2 mt-3">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onContinue}
                            className="rounded-full"
                        >
                            Continue Reading
                        </Button>
                        <Button
                            size="sm"
                            onClick={onGenerateNew}
                            disabled={isGenerating}
                            className="rounded-full"
                        >
                            {isGenerating ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            ) : (
                                <RefreshCw className="w-4 h-4 mr-2" />
                            )}
                            Generate New
                        </Button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
