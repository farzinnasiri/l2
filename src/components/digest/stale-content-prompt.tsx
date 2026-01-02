"use client";

import React from "react";
import { motion } from "framer-motion";
import { Calendar, RefreshCw, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StaleContentPromptProps {
    onDismiss: () => void;
    onGenerateNew: () => void;
    isGenerating: boolean;
}

export function StaleContentPrompt({ onDismiss, onGenerateNew, isGenerating }: StaleContentPromptProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="relative mb-6 p-4 rounded-2xl border border-orange-500/30 bg-orange-500/5"
        >
            {/* Close button */}
            <button
                onClick={onDismiss}
                className="absolute top-3 right-3 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Dismiss"
            >
                <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 pr-6">
                <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-orange-500" />
                </div>

                <div className="flex-1">
                    <h3 className="font-semibold text-sm">You have unread content</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        Continue where you left off, or generate fresh content for today.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 mt-3">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onDismiss}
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
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <RefreshCw className="w-4 h-4" />
                            )}
                            Generate New
                        </Button>
                    </div>
                </div>
            </div>
        </motion.div>
    );
}
