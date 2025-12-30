"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { UserProfile } from "@/types/user";
import { LANGUAGES } from "@/components/language-context";
import { CheckCircle2, ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";

interface SummaryStepProps {
    data: Partial<UserProfile>;
    onBack: () => void;
    onComplete: () => void;
}

const INTEREST_LABELS: Record<string, { label: string; icon: string }> = {
    ai_coding: { label: "AI & Coding", icon: "🤖" },
    motorsports: { label: "Motorsports & Racing", icon: "🏎️" },
    cyberpunk: { label: "Cyberpunk", icon: "🌆" },
    space: { label: "Space Exploration", icon: "🚀" },
    gadgets: { label: "Future Tech", icon: "📱" },
    street_food: { label: "Street Food", icon: "🍜" },
    coffee: { label: "Coffee Culture", icon: "☕" },
    minimalism: { label: "Minimalism", icon: "🌿" },
    digital_nomad: { label: "Digital Nomad", icon: "💻" },
    fitness: { label: "Active Life", icon: "🏃" },
    travel: { label: "World Travel", icon: "✈️" },
    anime: { label: "Anime", icon: "⛩️" },
    indie_music: { label: "Indie Music", icon: "🎸" },
    modern_art: { label: "Modern Art", icon: "🎨" },
    true_crime: { label: "True Crime", icon: "🔍" },
    cinema: { label: "Film & Cinema", icon: "🎬" },
    photography: { label: "Photography", icon: "📸" },
    stoicism: { label: "Stoicism", icon: "🏛️" },
    psychology: { label: "Psychology", icon: "🧠" },
    biohacking: { label: "Biohacking", icon: "🧪" },
    entrepreneurship: { label: "Entrepreneurship", icon: "📈" },
    history: { label: "Ancient History", icon: "🏺" },
};

export function SummaryStep({ data, onBack, onComplete }: SummaryStepProps) {
    const [isInterestsExpanded, setIsInterestsExpanded] = useState(false);
    const language = LANGUAGES[data.targetLanguage as keyof typeof LANGUAGES];

    const sections = [
        { id: "name", label: "Name", value: data.displayName, icon: "👤" },
        { id: "born", label: "Born", value: data.birthYear, icon: "📅" },
        { id: "learning", label: "Learning", value: language?.label, icon: language?.flag },
        { id: "interests", label: "Interests", value: data.interests?.length ? `${data.interests.length} topics` : "None", icon: "🌈" },
        { id: "voice", label: "Voice", value: ["The Insider", "The Journalist", "The Thinker", "The Catalyst", "The Tourguide"][(data.persona || 1) - 1], icon: "🎙️" },
    ];

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-md mx-auto px-4 pb-48">
            <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 mb-2"
            >
                <CheckCircle2 className="w-10 h-10" />
            </motion.div>

            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold italic">You're all set!</h2>
                <p className="text-muted-foreground italic">Ready to start your journey as a {sections[4].value}?</p>
            </div>

            <div className="w-full space-y-4 bg-muted/30 p-6 rounded-[2rem] border border-muted backdrop-blur-sm">
                {sections.map((s) => (
                    <div key={s.id}>
                        <div
                            className={cn(
                                "flex items-center justify-between py-3 transition-colors",
                                s.id === "interests" && "cursor-pointer hover:text-primary"
                            )}
                            onClick={() => s.id === "interests" && setIsInterestsExpanded(!isInterestsExpanded)}
                        >
                            <div className="flex items-center gap-3">
                                <span className="text-xl">{s.icon}</span>
                                <span className="text-sm font-medium text-muted-foreground uppercase tracking-tight">{s.label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-lg">{s.value}</span>
                                {s.id === "interests" && (
                                    isInterestsExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                )}
                            </div>
                        </div>

                        {s.id === "interests" && (
                            <AnimatePresence>
                                {isInterestsExpanded && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="flex flex-wrap gap-2 py-3 border-t border-muted/30 mt-1">
                                            {data.interests?.map((id) => {
                                                const interest = INTEREST_LABELS[id];
                                                return (
                                                    <div
                                                        key={id}
                                                        className="px-3 py-1 bg-primary/10 rounded-full text-xs font-medium flex items-center gap-1.5"
                                                    >
                                                        <span>{interest?.icon}</span>
                                                        {interest?.label}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        )}
                        {s.id !== "voice" && <div className="h-px bg-muted/50 w-full" />}
                    </div>
                ))}
            </div>

            <div className="fixed bottom-0 left-0 w-full p-6 sm:p-8 z-[100] flex flex-col gap-4 pointer-events-none">
                <div className="w-full max-w-md mx-auto space-y-3 pointer-events-auto">
                    <Button
                        onClick={onComplete}
                        size="lg"
                        className="w-full rounded-full h-14 text-xl font-black shadow-2xl shadow-primary/40 bg-primary hover:scale-[1.02] transition-transform"
                    >
                        Start Learning
                    </Button>
                    <Button
                        variant="ghost"
                        onClick={onBack}
                        className="w-full text-muted-foreground hover:text-foreground italic rounded-full h-12"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Go Back
                    </Button>
                </div>
            </div>
        </div>
    );
}
