"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
    BookOpen,
    BriefcaseBusiness,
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
import { OnboardingFooter } from "@/domains/learning-profile/ui/onboarding/onboarding-chrome";
import { ChoiceCard, ChoiceGroup, SelectionCount } from "@/domains/learning-profile/ui/onboarding/onboarding-choice";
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
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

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
    continueLabel,
}: {
    name: string;
    languageLabel: string;
    value: DesiredLanguageSelf;
    onChange: (value: DesiredLanguageSelf) => void;
    onBack?: () => void;
    onContinue: () => void;
    isSaving?: boolean;
    continueLabel?: string;
}) {
    const reduceMotion = useReducedMotion();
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

    return (
        <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4">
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
                        transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: MOTION_EASE_OUT }}
                    >
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <h3 id="desired-self-contexts" className="text-sm font-semibold">Where do you want to use it?</h3>
                            <SelectionCount count={value.contexts.length} max={DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT} />
                        </div>

                        <ChoiceGroup mode="multiple" labelledBy="desired-self-contexts" className="grid gap-3">
                            {DESIRED_LANGUAGE_SELF_CONTEXTS.map((option) => {
                                const Icon = CONTEXT_ICONS[option.id];
                                const selected = value.contexts.includes(option.id);
                                return (
                                    <ChoiceCard
                                        key={option.id}
                                        mode="multiple"
                                        selected={selected}
                                        disabled={!selected && value.contexts.length >= DESIRED_LANGUAGE_SELF_CONTEXT_LIMIT}
                                        onSelect={() => updateContext(option.id)}
                                        className="min-h-20"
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
                                    </ChoiceCard>
                                );
                            })}
                        </ChoiceGroup>
                    </motion.section>
                ) : (
                    <motion.section
                        key="qualities"
                        aria-labelledby="desired-self-qualities"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 24 }}
                        transition={{ duration: reduceMotion ? 0.12 : 0.22, ease: MOTION_EASE_OUT }}
                    >
                        <div className="mb-4 flex items-center justify-between gap-3">
                            <h3 id="desired-self-qualities" className="text-sm font-semibold">How do you want to come across?</h3>
                            <SelectionCount count={value.qualities.length} max={DESIRED_LANGUAGE_SELF_QUALITY_LIMIT} />
                        </div>

                        <ChoiceGroup mode="multiple" labelledBy="desired-self-qualities" className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                            {DESIRED_LANGUAGE_SELF_QUALITIES.map((option) => {
                                const Icon = QUALITY_ICONS[option.id];
                                const selected = value.qualities.includes(option.id);
                                return (
                                    <ChoiceCard
                                        key={option.id}
                                        mode="multiple"
                                        selected={selected}
                                        disabled={!selected && value.qualities.length >= DESIRED_LANGUAGE_SELF_QUALITY_LIMIT}
                                        onSelect={() => updateQuality(option.id)}
                                        className="min-h-14 gap-3 rounded-xl px-3 py-2 text-sm font-medium"
                                    >
                                        <span className={cn(
                                            "grid size-8 shrink-0 place-items-center rounded-lg",
                                            selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                                        )}>
                                            <Icon className="size-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">{option.label}</span>
                                    </ChoiceCard>
                                );
                            })}
                        </ChoiceGroup>
                    </motion.section>
                )}
            </AnimatePresence>

            <OnboardingFooter
                onBack={goBack}
                backLabel="Back"
                onPrimary={continueForward}
                primaryDisabled={!canContinue}
                primaryLabel={isSaving ? "Saving…" : step === "qualities" && continueLabel ? continueLabel : "Continue"}
            />
        </div>
    );
}
