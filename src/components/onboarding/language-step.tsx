"use client";

import { motion } from "framer-motion";
import { LANGUAGES, LanguageCode } from "@/components/language-context";
import { cn } from "@/lib/utils";

interface LanguageStepProps {
    name: string;
    value: string;
    onChange: (value: LanguageCode) => void;
}

export function LanguageStep({ name, value, onChange }: LanguageStepProps) {
    const languageList = Object.entries(LANGUAGES);

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">What language do you want to learn, {name}?</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full pt-4">

                {languageList.map(([id, lang]) => {
                    const isSelected = value === id;
                    return (
                        <motion.button
                            key={id}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => onChange(id as LanguageCode)}
                            className={cn(
                                "relative p-6 rounded-2xl text-center transition-colors duration-300 flex flex-col items-center gap-4 group bg-card border",
                                isSelected ? "border-transparent" : "border-muted"
                            )}
                        >
                            {/* Clipping Container for Background */}
                            <div className={cn(
                                "absolute inset-0 overflow-hidden rounded-2xl z-0 transition-colors duration-300",
                                isSelected ? "bg-primary/5" : "bg-transparent"
                            )}>
                                {/* Background Gradient */}
                                <div className={cn(
                                    "absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity bg-gradient-to-br",
                                    lang.gradient
                                )} />
                            </div>

                            {/* Content Layer */}
                            <div className="relative z-10 w-full flex flex-col items-center gap-4">
                                <div className="w-16 h-16 rounded-full bg-background flex items-center justify-center text-4xl shadow-sm border border-muted group-hover:border-primary/30 transition-colors">
                                    {lang.flag}
                                </div>

                                <div>
                                    <h4 className="text-lg font-bold">{lang.label}</h4>
                                    <p className="text-sm text-muted-foreground">
                                        {id === 'it' && 'Italiano'}
                                        {id === 'de' && 'Deutsch'}
                                        {id === 'es' && 'Español'}
                                    </p>
                                </div>
                            </div>

                            {/* Selection Overlays */}
                            {isSelected && (
                                <motion.div
                                    layoutId="selected-outline"
                                    className="absolute inset-0 border-2 border-primary rounded-2xl pointer-events-none z-20"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                />
                            )}
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
}
