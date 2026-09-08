"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    ArrowRight,
    BookOpen,
    BriefcaseBusiness,
    Check,
    ChevronLeft,
    Crown,
    Heart,
    House,
    KeyRound,
    Laugh,
    MessageCircle,
    Moon,
    Search,
    Shield,
    Sparkles,
    Target,
    Theater,
    Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT,
    DESIRED_LANGUAGE_SELF_CONTEXTS,
    DESIRED_LANGUAGE_SELF_QUALITIES,
    DESIRED_LANGUAGE_SELF_QUALITY_LIMIT,
    desiredLanguageSelfStatement,
    isCompleteDesiredLanguageSelf,
    type DesiredLanguageSelf,
    type DesiredLanguageSelfContext,
    type DesiredLanguageSelfQuality,
} from "@/domains/learning-profile/desired-language-self";
import { cn } from "@/lib/utils";

type ChoiceStep = "contexts" | "qualities";

const CONTEXT_ICONS: Record<DesiredLanguageSelfContext, LucideIcon> = {
    friendships: Users,
    closeness: Heart,
    work: BriefcaseBusiness,
    independence: KeyRound,
    heritage: House,
    culture: BookOpen,
};

const QUALITY_ICONS: Record<DesiredLanguageSelfQuality, LucideIcon> = {
    quick_witted: Laugh,
    direct: Target,
    warm: Heart,
    reserved: Moon,
    precise: Sparkles,
    diplomatic: MessageCircle,
    expressive: Theater,
    composed: Shield,
    authoritative: Crown,
    curious: Search,
};

function toggleValue<T extends string>(values: T[], value: T, limit: number) {
    if (values.includes(value)) return values.filter((item) => item !== value);
    return values.length >= limit ? values : [...values, value];
}

function firstName(value: string) {
    return value.trim().split(/\s+/)[0] || "there";
}

export function DesiredLanguageSelfStep({
    name,
    languageLabel,
    value,
    onChange,
    onBack,
    onContinue,
    isSaving = false,
}: {
    name: string;
    languageLabel: string;
    value: DesiredLanguageSelf;
    onChange: (value: DesiredLanguageSelf) => void;
    onBack?: () => void;
    onContinue: () => void;
    isSaving?: boolean;
}) {
    const reduceMotion = useReducedMotion();
    const [mounted, setMounted] = useState(false);
    const [step, setStep] = useState<ChoiceStep>(() =>
        isCompleteDesiredLanguageSelf(value) ? "qualities" : "contexts",
    );
    const statement = useMemo(
        () => desiredLanguageSelfStatement(languageLabel, value),
        [languageLabel, value],
    );

    const updateContext = (context: DesiredLanguageSelfContext) => {
        onChange({
            ...value,
            contexts: toggleValue(value.contexts, context, DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT),
        });
    };
    const updateQuality = (quality: DesiredLanguageSelfQuality) => {
        onChange({
            ...value,
            qualities: toggleValue(value.qualities, quality, DESIRED_LANGUAGE_SELF_QUALITY_LIMIT),
        });
    };

    const goBack = step === "qualities" ? () => setStep("contexts") : onBack;
    const canContinue = step === "contexts"
        ? value.contexts.length > 0
        : isCompleteDesiredLanguageSelf(value) && !isSaving;
    const continueForward = step === "contexts" ? () => setStep("qualities") : onContinue;

    useEffect(() => setMounted(true), []);

    return (
        <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 pb-32">
            <div className="space-y-2 text-center">
                <h2 className="text-3xl font-bold leading-tight">
                    {firstName(name)}, who do you want to be in {languageLabel}?
                </h2>
                <p aria-live="polite" className="text-muted-foreground leading-relaxed">
                    {statement}
                </p>
            </div>

            <AnimatePresence initial={false} mode="wait">
                {step === "contexts" ? (
                    <motion.section
                        key="contexts"
                        aria-labelledby="desired-self-contexts"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
                        transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <div className="mb-5 flex justify-center">
                            <div className="inline-flex items-center gap-2 rounded-full border border-muted bg-muted/50 px-4 py-2">
                                <span id="desired-self-contexts" className="text-sm font-medium">
                                    Pick up to <span className="font-bold">4</span>
                                    {" · "}
                                    <span className={cn(value.contexts.length > 0 ? "font-bold text-primary" : "text-muted-foreground")}>{value.contexts.length}</span> selected
                                </span>
                            </div>
                        </div>

                        <div className="grid gap-3">
                            {DESIRED_LANGUAGE_SELF_CONTEXTS.map((option) => {
                                const Icon = CONTEXT_ICONS[option.id];
                                const selected = value.contexts.includes(option.id);
                                return (
                                    <motion.button
                                        key={option.id}
                                        type="button"
                                        aria-pressed={selected}
                                        whileHover={{ x: 8 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => updateContext(option.id)}
                                        className={cn(
                                            "flex min-h-20 items-center gap-4 rounded-2xl border p-4 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                            selected
                                                ? "border-transparent bg-primary/10 shadow-sm"
                                                : "border-muted bg-card hover:border-primary/50",
                                        )}
                                    >
                                        <span className={cn(
                                            "grid size-11 shrink-0 place-items-center rounded-xl",
                                            selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                                        )}>
                                            <Icon className="size-5" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block font-bold">{option.label}</span>
                                            <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">{option.note}</span>
                                        </span>
                                        <span className={cn(
                                            "grid size-7 shrink-0 place-items-center rounded-full border-2 transition-colors",
                                            selected ? "border-primary bg-primary text-primary-foreground" : "border-muted",
                                        )}>
                                            {selected && <Check className="size-4" strokeWidth={3} />}
                                        </span>
                                    </motion.button>
                                );
                            })}
                        </div>
                    </motion.section>
                ) : (
                    <motion.section
                        key="qualities"
                        aria-labelledby="desired-self-qualities"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
                        transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <div className="mb-5 flex justify-center">
                            <div className="inline-flex items-center gap-2 rounded-full border border-muted bg-muted/50 px-4 py-2">
                                <span id="desired-self-qualities" className="text-sm font-medium">
                                    Pick up to <span className="font-bold">3</span>
                                    {" · "}
                                    <span className={cn(value.qualities.length > 0 ? "font-bold text-primary" : "text-muted-foreground")}>{value.qualities.length}</span> selected
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            {DESIRED_LANGUAGE_SELF_QUALITIES.map((option) => {
                                const Icon = QUALITY_ICONS[option.id];
                                const selected = value.qualities.includes(option.id);
                                return (
                                    <motion.button
                                        key={option.id}
                                        type="button"
                                        aria-pressed={selected}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => updateQuality(option.id)}
                                        className={cn(
                                            "flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                            selected
                                                ? "border-primary bg-primary/10"
                                                : "border-border bg-card hover:border-primary/50",
                                        )}
                                    >
                                        <span className={cn(
                                            "grid size-8 shrink-0 place-items-center rounded-lg",
                                            selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                                        )}>
                                            <Icon className="size-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">{option.label}</span>
                                        {selected && <Check className="size-4 shrink-0 text-primary" strokeWidth={3} />}
                                    </motion.button>
                                );
                            })}
                        </div>
                    </motion.section>
                )}
            </AnimatePresence>

            {mounted && createPortal(
                <div className="pointer-events-none fixed bottom-0 left-0 z-[100] flex w-full items-end justify-between p-6 sm:p-8">
                    <div className="pointer-events-auto">
                        {goBack && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={goBack}
                                className="h-14 w-14 rounded-full border border-border bg-background/80 text-muted-foreground shadow-lg backdrop-blur-xl transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:scale-[1.03] hover:text-primary active:scale-95"
                                aria-label={step === "qualities" ? "Back to life contexts" : "Previous onboarding step"}
                            >
                                <ChevronLeft className="size-6" />
                            </Button>
                        )}
                    </div>

                    <div className="pointer-events-auto">
                        <Button
                            type="button"
                            size="lg"
                            onClick={continueForward}
                            disabled={!canContinue}
                            className={cn(
                                "h-14 rounded-full px-8 text-lg font-bold shadow-xl transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                canContinue
                                    ? "bg-primary text-primary-foreground opacity-100 shadow-primary/30 hover:scale-105 active:scale-95"
                                    : "cursor-not-allowed bg-muted text-muted-foreground opacity-50 grayscale hover:scale-100",
                            )}
                        >
                            {isSaving ? "Saving…" : "Continue"}
                            {!isSaving && <ArrowRight className="ml-2 size-5" />}
                        </Button>
                    </div>
                </div>,
                document.body,
            )}
        </div>
    );
}
