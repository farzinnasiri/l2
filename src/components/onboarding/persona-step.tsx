"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useRef } from "react";

interface PersonaStepProps {
    name: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}

const PERSONAS = [
    {
        id: 1,
        title: "The Insider",
        desc: "Street-smart and effortlessly cool. Uses real slang, contractions, and raw language from local bars or group chats.",
        icon: "🤜🤛",
        color: "bg-orange-500",
    },
    {
        id: 2,
        title: "The Journalist",
        desc: "Sharp, objective, and sophisticated. Reports on the world with precision, using structured sentences and rich vocabulary.",
        icon: "📰",
        color: "bg-blue-500",
    },
    {
        id: 3,
        title: "The Thinker",
        desc: "Deep and contemplative. Reflects on life's big questions using complex, evocative language that challenges logic.",
        icon: "🧘",
        color: "bg-purple-500",
    },
    {
        id: 4,
        title: "The Catalyst",
        desc: "High-octane and relentless. Uses short, punchy, motivational bursts of text to keep adrenaline high and focus sharp.",
        icon: "⚡",
        color: "bg-yellow-500",
    },
    {
        id: 5,
        title: "The Tourguide",
        desc: "Rooted and idiomatic. Knows every hidden corner of the culture and teaches regional nuances and etiquette.",
        icon: "📍",
        color: "bg-emerald-500",
    },
];

export function PersonaStep({ name, value, onChange, onNext }: PersonaStepProps) {
    const scrollRef = useRef<HTMLDivElement>(null);

    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto px-4 overflow-hidden">
            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">How should your AI content sound, {name}?</h2>
                <p className="text-muted-foreground">Select exactly one persona</p>
            </div>

            <div
                ref={scrollRef}
                className="flex gap-6 overflow-x-auto pb-8 pt-4 px-4 no-scrollbar w-full snap-x"
            >
                {PERSONAS.map((persona) => (
                    <motion.button
                        key={persona.id}
                        whileHover={{ y: -8 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => onChange(persona.id)}
                        className={cn(
                            "relative flex-shrink-0 w-[280px] h-[400px] p-8 rounded-[2.5rem] border-2 text-left transition-all duration-500 snap-center flex flex-col justify-between overflow-hidden group",
                            value === persona.id
                                ? "border-primary bg-primary/5 shadow-2xl shadow-primary/20"
                                : "border-muted bg-card hover:border-primary/50"
                        )}
                    >
                        {/* Background Accent */}
                        <div className={cn("absolute top-0 right-0 w-32 h-32 blur-3xl opacity-10 group-hover:opacity-20 transition-opacity", persona.color)} />

                        <div className="space-y-4 relative z-10">
                            <div className="text-5xl mb-6">{persona.icon}</div>
                            <h4 className="text-2xl font-black">{persona.title}</h4>
                            <p className="text-muted-foreground leading-relaxed">{persona.desc}</p>
                        </div>

                        <div className="relative z-10 mt-auto">
                            <div className={cn(
                                "w-12 h-1 bg-muted rounded-full overflow-hidden",
                                value === persona.id && "bg-transparent"
                            )}>
                                <motion.div
                                    initial={false}
                                    animate={{ width: value === persona.id ? "100%" : "0%" }}
                                    className="h-full bg-primary"
                                />
                            </div>
                        </div>

                        {value === persona.id && (
                            <motion.div
                                layoutId="persona-glow"
                                className="absolute -inset-1 border-2 border-primary/50 rounded-[2.6rem] pointer-events-none blur-[2px]"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                            />
                        )}
                        {value === persona.id && (
                            <motion.div
                                layoutId="persona-border"
                                className="absolute inset-0 border-2 border-primary rounded-[2.5rem] pointer-events-none z-20"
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
