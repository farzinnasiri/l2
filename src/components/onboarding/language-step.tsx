"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { LANGUAGES, LanguageCode } from "@/components/language-context";
import { cn } from "@/lib/utils";

interface LanguageStepProps {
    value: string;
    onChange: (value: LanguageCode) => void;
}

export function LanguageStep({ value, onChange }: LanguageStepProps) {
    const [search, setSearch] = useState("");

    const filteredLanguages = Object.entries(LANGUAGES).filter(([id, lang]) =>
        lang.label.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto px-4">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">What are we learning today?</h2>
            </div>

            <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search languages..."
                    className="w-full bg-muted/50 border border-muted rounded-xl py-3 pl-10 pr-4 outline-none focus:ring-2 focus:ring-primary/20 transition-all placeholder:text-muted-foreground/50"
                />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
                {filteredLanguages.map(([id, lang]) => (
                    <motion.button
                        key={id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onChange(id as LanguageCode)}
                        className={cn(
                            "relative p-6 rounded-2xl border transition-all duration-300 flex flex-col items-center gap-4 text-center overflow-hidden group",
                            value === id
                                ? "border-primary bg-primary/5 shadow-lg shadow-primary/10"
                                : "border-muted bg-card hover:border-primary/50"
                        )}
                    >
                        {/* Background Gradient/Accents from LanguageConfig */}
                        <div className={cn("absolute inset-0 opacity-5 group-hover:opacity-10 transition-opacity bg-gradient-to-br", lang.gradient)} />

                        <div className="relative z-10 w-16 h-16 rounded-full bg-background flex items-center justify-center text-4xl shadow-sm border border-muted group-hover:border-primary/30 transition-colors">
                            {lang.flag}
                        </div>

                        <div className="relative z-10">
                            <h4 className="text-lg font-bold">{lang.label}</h4>
                            <p className="text-sm text-muted-foreground">
                                {id === 'it' && 'Italiano'}
                                {id === 'de' && 'Deutsch'}
                                {id === 'es' && 'Español'}
                            </p>
                        </div>

                        {value === id && (
                            <motion.div
                                layoutId="selected-outline"
                                className="absolute inset-0 border-2 border-primary rounded-2xl pointer-events-none"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                            />
                        )}
                    </motion.button>
                ))}
            </div>
        </div>
    );
}
