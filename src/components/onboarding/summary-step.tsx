"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { UserProfile } from "@/types/user";
import { LANGUAGES } from "@/components/language-context";
import { CheckCircle2, ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import { DOMAIN_LABELS, PERSONAS } from "@/constants/onboarding";
import { interestById } from "@/constants/interests";
import type { CoachScheduleDraft } from "@/types/coach-availability";

interface SummaryStepProps {
    data: Partial<UserProfile>;
    variant: "first_language" | "additional_language";
    onBack: () => void;
    onComplete: () => void;
    coachSchedule: CoachScheduleDraft;
}

export function SummaryStep({ data, variant, onBack, onComplete, coachSchedule }: SummaryStepProps) {
    const [isDomainsExpanded, setIsDomainsExpanded] = useState(false);
    const language = LANGUAGES[data.targetLanguage as keyof typeof LANGUAGES];
    const personaTitle = PERSONAS.find(p => p.id === data.persona)?.title || "The Insider";
    const interestPreview = data.interests?.length
        ? `${data.interests.slice(0, 4).map((id) => interestById(id)?.emoji).filter(Boolean).join(" ")}${data.interests.length > 4 ? ` +${data.interests.length - 4}` : ""}`
        : "None";
    const coachDays = new Set(coachSchedule.weeklySlots.map((slot) => slot.weekday)).size;
    const coachTimes = coachSchedule.weeklySlots.length;

    const languageSections = [
        { id: "learning", label: "Learning", value: language?.label, icon: language?.flag },
        { id: "domains", label: "Domains", value: data.domains?.length ? `${data.domains.length} topics` : "None", icon: "🌈" },
        { id: "interests", label: "Daily interests", value: interestPreview, icon: "🗞️" },
        { id: "voice", label: "Voice", value: personaTitle, icon: "🎙️" },
        { id: "coachHours", label: "Coach hours", value: `${coachDays} days · ${coachTimes} weekly ${coachTimes === 1 ? "time" : "times"}`, icon: "🕰️" },
    ];
    const sections = variant === "first_language"
        ? [
            { id: "name", label: "Name", value: data.displayName, icon: "👤" },
            { id: "born", label: "Born", value: data.birthYear, icon: "📅" },
            ...languageSections,
        ]
        : languageSections;
    const isAdditionalLanguage = variant === "additional_language";


    return (
        <div className="flex flex-col items-center gap-8 w-full max-w-md mx-auto px-4 pb-48">
            <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 mb-2"
            >
                <CheckCircle2 className="w-10 h-10" />
            </motion.div>

            <div className="text-center space-y-2">
                <h2 className="text-3xl font-bold">
                    {isAdditionalLanguage ? `${language?.label} is ready` : "You're all set!"}
                </h2>
                <p className="text-muted-foreground">
                    Ready to start learning as a {personaTitle}?
                </p>
            </div>

            <div className="w-full space-y-4 bg-muted/30 p-6 rounded-[2rem] border border-muted backdrop-blur-sm">
                {sections.map((s) => (
                    <div key={s.id}>
                        <div
                            className={cn(
                                "flex items-center justify-between py-3 transition-colors",
                                s.id === "domains" && "cursor-pointer hover:text-primary"
                            )}
                            onClick={() => s.id === "domains" && setIsDomainsExpanded(!isDomainsExpanded)}
                        >
                            <div className="flex items-center gap-3">
                                <span className="text-xl">{s.icon}</span>
                                <span className="text-sm font-medium text-muted-foreground uppercase tracking-tight">{s.label}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-lg">{s.value}</span>
                                {s.id === "domains" && (
                                    isDomainsExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                )}
                            </div>
                        </div>

                        {s.id === "domains" && (
                            <AnimatePresence>
                                {isDomainsExpanded && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden no-scrollbar"
                                    >
                                        <div className="flex flex-wrap gap-2 py-3 border-t border-muted/30 mt-1">
                                            {data.domains?.map((id) => {
                                                const domain = DOMAIN_LABELS[id];
                                                return (
                                                    <div
                                                        key={id}
                                                        className="px-3 py-1 bg-primary/10 rounded-full text-xs font-medium flex items-center gap-1.5"
                                                    >
                                                        <span>{domain?.icon}</span>
                                                        {domain?.label}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        )}
                        {s.id !== sections.at(-1)?.id && <div className="h-px bg-muted/50 w-full" />}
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
                        {isAdditionalLanguage ? `Start learning ${language?.label ?? "this language"}` : "Start Learning"}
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
