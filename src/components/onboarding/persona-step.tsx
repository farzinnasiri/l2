"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PERSONAS } from "@/constants/onboarding";
import { useRef } from "react";

interface PersonaStepProps {
    name: string;
    value: number;
    onChange: (value: number) => void;
    onNext: () => void;
}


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
                className="flex gap-6 overflow-x-auto pb-8 pt-4 px-4 no-scrollbar w-full snap-x scroll-smooth"
            >
                {PERSONAS.map((persona) => {
                    const isSelected = value === persona.id;
                    return (
                        <motion.button
                            key={persona.id}
                            whileHover={{ y: -8 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => onChange(persona.id)}
                            className={cn(
                                "relative flex-shrink-0 w-[280px] h-[400px] rounded-[2.5rem] text-left transition-colors duration-500 snap-center group bg-card border-2",
                                isSelected ? "border-transparent" : "border-muted"
                            )}
                        >
                            {/* Clipping Container for Background Art */}
                            <div className={cn(
                                "absolute inset-0 overflow-hidden rounded-[2.5rem] z-0 transition-colors duration-500",
                                isSelected ? "bg-primary/5" : "bg-transparent"
                            )}>
                                {/* Background Accent */}
                                <div className={cn(
                                    "absolute top-0 right-0 w-32 h-32 blur-3xl transition-opacity duration-500",
                                    persona.color,
                                    isSelected ? "opacity-20" : "opacity-0 group-hover:opacity-10"
                                )} />
                            </div>

                            {/* Content Layer */}
                            <div className="relative z-10 w-full h-full p-8 flex flex-col justify-between">
                                <div className="space-y-4">
                                    <div className="text-5xl mb-6">{persona.icon}</div>
                                    <h4 className="text-2xl font-black">{persona.title}</h4>
                                    <p className="text-muted-foreground leading-relaxed">{persona.desc}</p>
                                </div>

                                <div className="mt-auto">
                                    <div className={cn(
                                        "w-12 h-1 bg-muted rounded-full overflow-hidden",
                                        isSelected && "bg-transparent"
                                    )}>
                                        <motion.div
                                            initial={false}
                                            animate={{ width: isSelected ? "100%" : "0%" }}
                                            className="h-full bg-primary"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Selection Overlays */}
                            {isSelected && (
                                <motion.div
                                    layoutId="persona-border"
                                    className="absolute inset-0 z-20 border-2 border-primary rounded-[2.5rem] pointer-events-none"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                />
                            )}
                        </motion.button>
                    );
                })}
            </div>

        </div >
    );
}
