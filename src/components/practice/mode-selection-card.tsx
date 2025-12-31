"use client";

import { motion } from "framer-motion";
import { Zap, Target } from "lucide-react";

interface ModeSelectionCardProps {
    onSelectMode: (termCount: number) => void;
}

export function ModeSelectionCard({ onSelectMode }: ModeSelectionCardProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center space-y-8 p-6 text-center w-full max-w-md mx-auto"
        >
            <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight">Choose Your Mode</h1>
                <p className="text-muted-foreground text-lg">
                    Select how many terms you'd like to practice
                </p>
            </div>

            <div className="w-full space-y-4">
                {/* Quick Mode - 5 terms */}
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onSelectMode(5)}
                    className="w-full p-6 rounded-2xl bg-gradient-to-br from-orange-500/10 to-orange-600/10 border-2 border-orange-500/20 hover:border-orange-500/40 transition-all group"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center group-hover:bg-orange-500/30 transition-colors">
                            <Zap className="w-6 h-6 text-orange-500" />
                        </div>
                        <div className="flex-1 text-left">
                            <h3 className="text-xl font-bold">Quick Session</h3>
                            <p className="text-sm text-muted-foreground">5 terms • 10 tasks • ~5 min</p>
                        </div>
                    </div>
                </motion.button>

                {/* Standard Mode - 10 terms */}
                <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onSelectMode(10)}
                    className="w-full p-6 rounded-2xl bg-gradient-to-br from-blue-500/10 to-blue-600/10 border-2 border-blue-500/20 hover:border-blue-500/40 transition-all group"
                >
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/30 transition-colors">
                            <Target className="w-6 h-6 text-blue-500" />
                        </div>
                        <div className="flex-1 text-left">
                            <h3 className="text-xl font-bold">Standard Session</h3>
                            <p className="text-sm text-muted-foreground">10 terms • 20 tasks • ~10 min</p>
                        </div>
                    </div>
                </motion.button>
            </div>

            <p className="text-xs text-muted-foreground max-w-sm">
                Each term will be tested twice: once for context inference and once for sentence reconstruction
            </p>
        </motion.div>
    );
}
