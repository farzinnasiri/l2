"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface ProficiencyStepProps {
    name: string;
    language: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

const PROFICIENCY_LEVELS = [
    { id: 1, title: "Total Stranger", desc: "I don't recognize a single word.", icon: "😶" },
    { id: 2, title: "The Tourist", desc: "I know 'Hello' and maybe 'Coffee'.", icon: "☕" },
    { id: 3, title: "The Eavesdropper", desc: "I understand the gist but can't speak.", icon: "👂" },
    { id: 4, title: "The Basic Speaker", desc: "I can survive daily life with simple sentences.", icon: "🗣️" },
    { id: 5, title: "The Intermediate", desc: "I can discuss my opinions, though I struggle with nuance.", icon: "💡" },
    { id: 6, title: "The Almost-Native", desc: "I'm refining my flow and professional vocabulary.", icon: "💎" },
];

export function ProficiencyStep({ name, language, value, onChange, onNext }: ProficiencyStepProps) {
    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">
                    How much {language} do you already know?
                </h2>
                <p className="text-muted-foreground">(be honest)</p>
            </div>

            <div className="flex flex-col gap-3 w-full">
                {PROFICIENCY_LEVELS.map((level) => (
                    <motion.button
                        key={level.id}
                        whileHover={{ x: 8 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => {
                            onChange(level.id);
                            // We'll let the user click "Continue" or maybe auto-advance?
                            // Request says "Vertical Stack of 6 Cards", doesn't explicitly say auto-advance.
                            // I'll add a continue button for safety since it's a list.
                        }}
                        className={cn(
                            "flex items-center gap-4 p-4 rounded-2xl border text-left transition-all duration-300",
                            value === level.id
                                ? "border-primary bg-primary/10 shadow-sm"
                                : "border-muted bg-card hover:border-primary/50"
                        )}
                    >
                        <span className="text-3xl">{level.icon}</span>
                        <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-lg">{level.title}</h4>
                            <p className="text-sm text-muted-foreground leading-tight">{level.desc}</p>
                        </div>
                        {value === level.id && (
                            <div className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        )}
                    </motion.button>
                ))}
            </div>

        </div>
    );
}
