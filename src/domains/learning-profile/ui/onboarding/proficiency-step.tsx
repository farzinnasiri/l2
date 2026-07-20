"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { PROFICIENCY_LEVELS } from "@/domains/learning-profile/profile-options";
import { LANGUAGES } from "@/domains/learning-profile/languages";

interface ProficiencyStepProps {
    name: string;
    language: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}


export function ProficiencyStep({ name, language, value, onChange }: ProficiencyStepProps) {
    const languageLabel = LANGUAGES[language as keyof typeof LANGUAGES]?.label;

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-lg mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">
                    What’s your current {languageLabel ? `${languageLabel} ` : ""}level, {name}?
                </h2>
                <p className="text-muted-foreground">There’s no wrong answer.</p>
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
                            "flex items-center gap-4 p-4 rounded-2xl border text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                            value === level.id
                                ? "border-transparent bg-primary/10 shadow-sm"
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
