"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LANGUAGE_ARCHETYPES } from "@/domains/learning-profile/language-archetypes";
import { isLanguageCode, LANGUAGES } from "@/domains/learning-profile/languages";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

export function LanguageArchetypeStep({ language, value, onChange }: {
    language: string;
    value: string | null;
    onChange: (value: string | null) => void;
}) {
    const reducedMotion = useReducedMotion();
    const { playSound } = useSoundEffects();
    if (!isLanguageCode(language)) return null;
    const options = LANGUAGE_ARCHETYPES[language];
    return (
        <div className="relative left-1/2 flex w-[calc(100vw-3rem)] max-w-4xl -translate-x-1/2 flex-col items-center gap-6 px-4 sm:w-[calc(100vw-6rem)] sm:gap-8">
            <div className="space-y-2 text-center">
                <h2 className="text-3xl font-bold">How would you love to express yourself in {LANGUAGES[language].label}?</h2>
                <p className="text-muted-foreground">Choose a voice to grow into. L2 will help you make it your own.</p>
            </div>
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Your expression style">
                {options.map((option) => {
                    const selected = value === option.id;
                    return (
                        <motion.button
                            type="button"
                            key={option.id}
                            aria-pressed={selected}
                            onClick={() => {
                                playSound("interaction.toggle");
                                onChange(selected ? null : option.id);
                            }}
                            whileHover={reducedMotion ? undefined : { y: -4 }}
                            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                            className={cn(
                                "relative grid grid-cols-[100px_1fr] overflow-hidden rounded-2xl border-2 bg-card text-left transition-colors duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:flex sm:flex-col",
                                selected ? "border-primary bg-primary/5" : "border-muted hover:border-primary/40",
                            )}
                        >
                            <div className="relative h-full min-h-[180px] w-full sm:aspect-[2/3] sm:h-auto sm:min-h-0 sm:shrink-0">
                                <Image src={`/images/language-archetypes/${option.id}-illustrated.webp`} alt="" fill sizes="(min-width: 640px) 280px, 100px" className="object-cover" />
                            </div>
                            <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xl font-bold">{option.name}</h3>
                                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", selected ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                                        {selected && <Check className="size-3.5" />}
                                    </span>
                                </div>
                                <p className="text-sm text-muted-foreground">{option.description}</p>
                                <div className="mt-auto pt-3">
                                    <p className="text-sm leading-relaxed" lang={language}>“{option.example}”</p>
                                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{option.translation}</p>
                                </div>
                            </div>
                        </motion.button>
                    );
                })}
            </div>
            <div className="space-y-1 text-center">
                <Button type="button" variant="ghost" aria-pressed={value === null} onClick={() => onChange(null)} className="text-muted-foreground">
                    {value === null && <Check className="size-4" />}
                    I’m still discovering
                </Button>
                <p className="text-xs text-muted-foreground">Optional. You can change this anytime in Settings.</p>
            </div>
        </div>
    );
}
