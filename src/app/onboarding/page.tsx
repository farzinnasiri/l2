"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/auth-context";
import { useRouter } from "next/navigation";
import { useOnboarding } from "@/components/onboarding-provider";
import { UserProfile } from "@/types/user";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ArrowRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useTTS } from "@/components/tts-context";
import { useTheme } from "next-themes";
import { DEFAULT_THEME_COLOR, isThemeColor, ThemeColor } from "@/constants/theme-colors";
import { useSoundEffects } from "@/components/sound-effects-provider";

// Sub-components will be imported here
import { NameStep } from "@/components/onboarding/name-step";
import { AgeStep } from "@/components/onboarding/age-step";
import { LanguageStep } from "@/components/onboarding/language-step";
import { ProficiencyStep } from "@/components/onboarding/proficiency-step";
import { DomainStep } from "@/components/onboarding/domain-step";
import { InterestStep } from "@/components/onboarding/interest-step";
import { PersonaStep } from "@/components/onboarding/persona-step";
import { LearningGoalStep } from "@/components/onboarding/learning-goal-step";
import { LanguageLifeStep } from "@/components/onboarding/language-life-step";
import { VoiceStep } from "@/components/onboarding/voice-step";
import { AppearanceStep } from "@/components/onboarding/appearance-step";
import { SummaryStep } from "@/components/onboarding/summary-step";

const TOTAL_STEPS = 12;

type Proficiency = 1 | 2 | 3 | 4 | 5 | 6;
type Persona = 1 | 2 | 3 | 4 | 5;
type LearningGoal = 1 | 2 | 3 | 4 | 5;

function toProficiency(value: number | undefined): Proficiency {
    return value && value >= 1 && value <= 6 ? value as Proficiency : 1;
}

function toPersona(value: number | undefined): Persona {
    return value && value >= 1 && value <= 5 ? value as Persona : 1;
}

function toLearningGoals(values: number[] | undefined): LearningGoal[] {
    return (values || []).filter((value): value is LearningGoal => value >= 1 && value <= 5);
}

const DEFAULT_FORM_DATA: Partial<UserProfile> = {
    displayName: "",
    birthYear: 2000,
    targetLanguage: "",
    proficiency: 0,
    domains: [],
    interests: [],
    persona: 0,
    learningGoals: [],
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
};

function profileToFormData(profile: UserProfile | null): Partial<UserProfile> {
    if (!profile) return DEFAULT_FORM_DATA;

    return {
        displayName: profile.displayName || "",
        birthYear: profile.birthYear || 2000,
        targetLanguage: profile.targetLanguage || "",
        proficiency: profile.proficiency || 0,
        domains: profile.domains || [],
        interests: profile.interests || [],
        persona: profile.persona || 0,
        learningGoals: profile.learningGoals || profile.missions || [],
        trainingRhythm: profile.trainingRhythm || "flow",
        exposureChannels: profile.exposureChannels?.length ? profile.exposureChannels : ["l2_only"],
    };
}

export default function OnboardingPage() {
    const { user } = useAuth();
    const { profile } = useOnboarding();
    const { voice, speed } = useTTS();
    const { theme = "system", setTheme } = useTheme();
    const { playSound } = useSoundEffects();
    const router = useRouter();
    const saveOnboarding = useMutation(api.users.saveOnboarding);
    const saveSettings = useMutation(api.settings.save);
    const storedSettings = useQuery(api.settings.get, user ? {} : "skip");
    const [step, setStep] = useState(0);
    const [direction, setDirection] = useState<1 | -1>(1);
    const [formDraft, setFormDraft] = useState<Partial<UserProfile>>({});
    const [themeColor, setThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const hydratedSettings = useRef<string | null>(null);

    useEffect(() => {
        if (!storedSettings) return;
        const settingsVersion = `${storedSettings._id}:${storedSettings.updatedAt}`;
        if (hydratedSettings.current === settingsVersion) return;
        hydratedSettings.current = settingsVersion;
        if (storedSettings.theme) setTheme(storedSettings.theme);
        const savedColor = isThemeColor(storedSettings.themeColor) ? storedSettings.themeColor : DEFAULT_THEME_COLOR;
        setThemeColor(savedColor);
    }, [storedSettings, setTheme]);
    const profileFormData = useMemo(() => profileToFormData(profile), [profile]);
    const formData = useMemo(() => ({
        ...profileFormData,
        ...formDraft,
    }), [profileFormData, formDraft]);

    const nextStep = () => {
        setDirection(1);
        playSound("navigation.forward");
        setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1));
    };
    const prevStep = () => {
        setDirection(-1);
        playSound("navigation.backward");
        setStep((s) => Math.max(s - 1, 0));
    };

    const updateData = (data: Partial<UserProfile>) => {
        setFormDraft((prev) => ({ ...prev, ...data }));
    };

    const handleComplete = async () => {
        if (!user) return;

        try {
            await saveOnboarding({
                displayName: formData.displayName || user.displayName || "Learner",
                birthYear: formData.birthYear || 2000,
                targetLanguage: formData.targetLanguage as "it" | "de" | "es",
                proficiency: toProficiency(formData.proficiency),
                domains: formData.domains || [],
                interests: formData.interests || [],
                persona: toPersona(formData.persona),
                learningGoals: toLearningGoals(formData.learningGoals),
                trainingRhythm: formData.trainingRhythm || "flow",
                exposureChannels: formData.exposureChannels?.length ? formData.exposureChannels : ["l2_only"],
            });
            await saveSettings({
                voice,
                speed,
                theme,
                themeColor,
            });
            playSound("hero.milestone");
            router.push("/");
        } catch (error) {
            console.error("Error saving profile:", error);
            playSound("notification.error");
        }
    };

    const currentProgress = ((step + 1) / TOTAL_STEPS) * 100;

    return (
        <div className="flex flex-col w-full pb-32">
            {/* Progress Bar */}
            <div className="fixed top-0 left-0 w-full p-4 z-50 bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
                <Progress value={currentProgress} className="h-1 bg-muted shrink-0" />
            </div>

            <div className="flex flex-col py-12">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={step}
                        custom={direction}
                        initial={{ transform: `translateX(${direction * 24}px)`, opacity: 0 }}
                        animate={{ transform: "translateX(0px)", opacity: 1 }}
                        exit={{ transform: `translateX(${direction * -16}px)`, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="w-full"
                    >
                        {step === 0 && <NameStep value={formData.displayName || ""} onChange={(v: string) => updateData({ displayName: v })} onNext={nextStep} />}
                        {step === 1 && <AgeStep name={formData.displayName || ""} value={formData.birthYear || 2000} onChange={(v: number) => updateData({ birthYear: v })} onNext={nextStep} />}
                        {step === 2 && <LanguageStep name={formData.displayName || ""} value={formData.targetLanguage || ""} onChange={(v: string) => updateData({ targetLanguage: v })} />}
                        {step === 3 && <ProficiencyStep name={formData.displayName || ""} language={formData.targetLanguage || ""} value={formData.proficiency || 0} onChange={(v: number) => updateData({ proficiency: v })} onNext={nextStep} />}
                        {step === 4 && <DomainStep name={formData.displayName || ""} value={formData.domains || []} onChange={(v: string[]) => updateData({ domains: v })} />}
                        {step === 5 && <InterestStep name={formData.displayName || ""} value={formData.interests || []} onChange={(v: string[]) => updateData({ interests: v })} />}
                        {step === 6 && <PersonaStep name={formData.displayName || ""} value={formData.persona || 0} onChange={(v: number) => updateData({ persona: v })} onNext={nextStep} />}
                        {step === 7 && <LearningGoalStep name={formData.displayName || ""} value={formData.learningGoals || []} onChange={(v: number[]) => updateData({ learningGoals: v })} onNext={nextStep} />}
                        {step === 8 && <LanguageLifeStep rhythm={formData.trainingRhythm || "flow"} exposure={formData.exposureChannels || ["l2_only"]} onRhythmChange={(value) => updateData({ trainingRhythm: value })} onExposureChange={(value) => updateData({ exposureChannels: value })} />}
                        {step === 9 && <AppearanceStep theme={theme} themeColor={themeColor} onThemeChange={setTheme} onThemeColorChange={setThemeColor} />}
                        {step === 10 && <VoiceStep />}
                        {step === 11 && <SummaryStep data={formData} onBack={prevStep} onComplete={handleComplete} />}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Mobile/Desktop Navigation Bar */}
            <div className="fixed bottom-0 left-0 w-full p-6 sm:p-8 z-[100] flex justify-between items-end pointer-events-none">
                {/* Back Button */}
                <div className="pointer-events-auto">
                    {step > 0 && step < TOTAL_STEPS - 1 && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={prevStep}
                            className="rounded-full w-14 h-14 border border-border bg-background/80 backdrop-blur-xl shadow-lg hover:scale-[1.03] active:scale-95 transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] text-muted-foreground hover:text-primary"
                        >
                            <ChevronLeft className="w-6 h-6" />
                        </Button>
                    )}
                </div>

                {/* Continue/Next Button */}
                <div className="pointer-events-auto">
                    <AnimatePresence>
                        {step !== TOTAL_STEPS - 1 && (
                            <motion.div
                                initial={{ scale: 0.94, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.94, opacity: 0 }}
                                key="continue-btn"
                            >
                                <Button
                                    onClick={nextStep}
                                    disabled={
                                        (step === 0 && !formData.displayName) ||
                                        (step === 1 && !formData.birthYear) ||
                                        (step === 2 && !formData.targetLanguage) ||
                                        (step === 3 && !formData.proficiency) ||
                                        (step === 4 && (formData.domains?.length || 0) > 5) ||
                                        (step === 5 && (formData.interests?.length || 0) > 15) ||
                                        (step === 6 && !formData.persona) ||
                                        (step === 7 && (formData.learningGoals?.length || 0) < 1)
                                    }
                                    size="lg"
                                    className={cn(
                                        "rounded-full h-14 px-8 text-lg font-bold shadow-xl transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                        (
                                            (step === 0 && formData.displayName) ||
                                            (step === 1 && formData.birthYear) ||
                                            (step === 2 && formData.targetLanguage) ||
                                            (step === 3 && formData.proficiency) ||
                                            step === 4 || // Domains optional
                                            step === 5 || // Interests optional
                                            (step === 6 && formData.persona) ||
                                            (step === 7 && (formData.learningGoals?.length || 0) >= 1) ||
                                            step === 8 ||
                                            step === 9
                                        )
                                            ? "bg-primary text-primary-foreground shadow-primary/30 hover:scale-105 active:scale-95 opacity-100"
                                            : "bg-muted text-muted-foreground opacity-50 grayscale hover:scale-100 cursor-not-allowed"
                                    )}
                                >
                                    Continue
                                    <ArrowRight className="ml-2 w-5 h-5" />
                                </Button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    );
}
