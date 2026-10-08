"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useRouter } from "next/navigation";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import type {
    Learner,
    LearningProfile,
    LearningProfileSetupDraft,
} from "@/domains/learning-profile/model";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ArrowRight, Save, X } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useTTS } from "@/platform/audio/tts-context";
import { useTheme } from "next-themes";
import { DEFAULT_THEME_COLOR, isThemeColor, ThemeColor } from "@/platform/browser/theme-colors";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { MAX_READING_INTERESTS } from "@/domains/learning-profile/interests";
import { isLanguageCode, LANGUAGES, type LanguageCode } from "@/domains/learning-profile/languages";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
    isCompleteDesiredLanguageSelf,
    type DesiredLanguageSelf,
} from "@/domains/learning-profile/desired-language-self";
import {
    ADDITIONAL_LANGUAGE_FLOW,
    PROFILE_EDIT_LABELS,
    clearLanguageSetupReturn,
    isProfileEditSection,
    languageSetupReturn,
    onboardingFlowFor,
    rememberLanguageSetupReturn,
    type OnboardingFlow,
    type ProfileEditSection,
} from "@/domains/learning-profile/onboarding-flow";

// Sub-components will be imported here
import { NameStep } from "@/domains/learning-profile/ui/onboarding/name-step";
import { AgeStep } from "@/domains/learning-profile/ui/onboarding/age-step";
import { LanguageStep } from "@/domains/learning-profile/ui/onboarding/language-step";
import { ProficiencyStep } from "@/domains/learning-profile/ui/onboarding/proficiency-step";
import { InterestAreaStep } from "@/domains/learning-profile/ui/onboarding/interest-area-step";
import { InterestStep } from "@/domains/learning-profile/ui/onboarding/interest-step";
import { CoachStyleStep } from "@/domains/learning-profile/ui/onboarding/coach-style-step";
import { LanguageArchetypeStep } from "@/domains/learning-profile/ui/onboarding/language-archetype-step";
import { DesiredLanguageSelfStep } from "@/domains/learning-profile/ui/onboarding/desired-language-self-step";
import { LanguageLifeStep } from "@/domains/learning-profile/ui/onboarding/language-life-step";
import { VoiceStep } from "@/domains/learning-profile/ui/onboarding/voice-step";
import { AppearanceStep } from "@/domains/learning-profile/ui/onboarding/appearance-step";
import { SummaryStep } from "@/domains/learning-profile/ui/onboarding/summary-step";
import { CommitmentExperience } from "@/domains/learning-profile/ui/onboarding/commitment-experience";
import {
    coachScheduleDraftMatchesAllowance,
    defaultCoachSchedule,
    defaultCoachScheduleForAllowance,
} from "@/domains/coach-access/policy";
import type { CoachScheduleDraft } from "@/domains/coach-access/model";
import { CoachScheduleDesigner } from "@/domains/coach-access/ui/coach-schedule-designer";

type Proficiency = 0 | 1 | 2 | 3 | 4 | 5 | 6;
type CoachStyle = 1 | 2 | 3 | 4 | 5;

function toProficiency(value: number | undefined): Proficiency {
    return value !== undefined && value >= 0 && value <= 6 ? value as Proficiency : 1;
}

function toCoachStyle(value: number | undefined): CoachStyle {
    return value && value >= 1 && value <= 5 ? value as CoachStyle : 1;
}

const DEFAULT_FORM_DATA: Partial<LearningProfileSetupDraft> = {
    displayName: "",
    birthYear: 2000,
    learningLanguage: "",
    proficiencyLevel: -1,
    interestAreas: [],
    interests: [],
    coachStyle: 0,
    languageArchetype: null,
    desiredLanguageSelf: { contexts: [], qualities: [] },
    trainingRhythm: "flow",
    exposureChannels: ["l2_only"],
};

function profileToFormData(
    learner: Learner | null,
    learningProfile: LearningProfile | null,
): Partial<LearningProfileSetupDraft> {
    if (!learner && !learningProfile) return DEFAULT_FORM_DATA;

    return {
        displayName: learner?.displayName || "",
        birthYear: learner?.birthYear || 2000,
        learningLanguage: learningProfile?.learningLanguage || "",
        proficiencyLevel: learningProfile?.proficiencyLevel ?? -1,
        interestAreas: learningProfile?.interestAreas || [],
        interests: learningProfile?.interests || [],
        coachStyle: learningProfile?.coachStyle || 0,
        languageArchetype: learningProfile?.languageArchetype ?? null,
        desiredLanguageSelf: learningProfile?.desiredLanguageSelf || { contexts: [], qualities: [] },
        trainingRhythm: learningProfile?.trainingRhythm || "flow",
        exposureChannels: learningProfile?.exposureChannels?.length ? learningProfile.exposureChannels : ["l2_only"],
    };
}

export default function OnboardingPage() {
    const { user } = useAuth();
    const { learner, learningProfile, loading: onboardingLoading } = useOnboarding();
    const {
        language,
        profile: activeLearningProfile,
        profiles,
        loading: languageLoading,
        setLanguage,
    } = useLanguage();
    const { voice, speed } = useTTS();
    const { theme = "system", setTheme } = useTheme();
    const { playSound } = useSoundEffects();
    const router = useRouter();
    const updateProfile = useMutation(api.domains.identity.interface.updateProfile);
    const createLearningProfile = useMutation(api.domains.learning_profile.interface.create);
    const completeLearningProfile = useMutation(api.domains.learning_profile.interface.completeSetup);
    const updateLearningProfile = useMutation(api.domains.learning_profile.interface.update);
    const saveSettings = useMutation(api.domains.identity.settings_interface.save);
    const saveCoachSchedule = useMutation(api.domains.coach_access.availability_interface.saveRecurringSchedule);
    const [editingSection, setEditingSection] = useState<ProfileEditSection | null>();
    const [presentationNow] = useState(() => Date.now());
    const storedSettings = useQuery(api.domains.identity.settings_interface.get, user ? {} : "skip");
    const currentCoachSchedule = useQuery(
        api.domains.coach_access.availability_interface.getSchedule,
        editingSection === "coachSchedule" && activeLearningProfile?.setupStatus === "completed"
            ? { learningProfileId: activeLearningProfile.learningProfileId, presentationNow }
            : "skip",
    );
    const coachPolicy = useQuery(
        api.domains.coach_access.policies_interface.getCurrent,
        user && activeLearningProfile?.setupStatus !== "completed" ? {} : "skip",
    );
    const [stepIndex, setStepIndex] = useState(0);
    const [direction, setDirection] = useState<1 | -1>(1);
    const [formDraft, setFormDraft] = useState<Partial<LearningProfileSetupDraft>>({});
    const [coachScheduleDraft, setCoachScheduleDraft] = useState<CoachScheduleDraft>(() => defaultCoachSchedule("flow"));
    const hydratedCoachSchedule = useRef<string | null>(null);
    const [themeColor, setThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const [flowOverride, setFlowOverride] = useState<OnboardingFlow | null>(null);
    const [returnLanguage, setReturnLanguage] = useState<LanguageCode | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const hydratedSettings = useRef<string | null>(null);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const section = params.get("edit");
        if (section === "coachHours" || section?.match(/^coachHours[1-5]$/)) {
            router.replace("/onboarding?edit=coachSchedule");
            setEditingSection("coachSchedule");
        } else {
            setEditingSection(isProfileEditSection(section) ? section : null);
        }
        const returnTo = params.get("returnTo") ?? languageSetupReturn();
        setReturnLanguage(returnTo && isLanguageCode(returnTo) ? returnTo : null);
    }, [router]);

    useEffect(() => {
        if (!storedSettings) return;
        const settingsVersion = `${storedSettings._id}:${storedSettings.updatedAt}`;
        if (hydratedSettings.current === settingsVersion) return;
        hydratedSettings.current = settingsVersion;
        if (storedSettings.theme) setTheme(storedSettings.theme);
        const savedColor = isThemeColor(storedSettings.themeColor) ? storedSettings.themeColor : DEFAULT_THEME_COLOR;
        setThemeColor(savedColor);
    }, [storedSettings, setTheme]);
    useEffect(() => {
        if (!currentCoachSchedule?.schedule) return;
        const version = `${currentCoachSchedule.schedule.id}:${currentCoachSchedule.schedule.revision}`;
        if (hydratedCoachSchedule.current === version) return;
        hydratedCoachSchedule.current = version;
        setCoachScheduleDraft({
            timeZone: currentCoachSchedule.schedule.timeZone,
            weeklySlots: currentCoachSchedule.schedule.weeklySlots,
            notificationsEnabled: currentCoachSchedule.schedule.notificationsEnabled,
            reminderOffsetMinutes: currentCoachSchedule.schedule.reminderOffsetMinutes,
        });
    }, [currentCoachSchedule]);
    const profileFormData = useMemo(
        () => profileToFormData(learner, learningProfile),
        [learner, learningProfile],
    );
    const formData = useMemo(() => ({
        ...profileFormData,
        ...formDraft,
    }), [profileFormData, formDraft]);
    useEffect(() => {
        if (currentCoachSchedule?.schedule) return;
        if (!coachPolicy?.scheduleAllowance) return;
        setCoachScheduleDraft(defaultCoachScheduleForAllowance(
            formData.trainingRhythm || "flow",
            coachPolicy.scheduleAllowance,
            coachPolicy.effectivePolicy.notificationsEnabled,
        ));
    }, [coachPolicy, currentCoachSchedule?.schedule, formData.trainingRhythm]);

    const derivedFlow = useMemo(() => {
        if (editingSection === undefined || onboardingLoading || languageLoading) return undefined;
        return onboardingFlowFor({
            editingSection,
            activeSetupStatus: activeLearningProfile?.setupStatus,
            hasCompletedProfile: profiles.some((item) => item.setupStatus === "completed"),
        });
    }, [activeLearningProfile?.setupStatus, editingSection, languageLoading, onboardingLoading, profiles]);
    const flow = flowOverride ?? derivedFlow;
    const currentStep = flow?.steps[stepIndex];

    useEffect(() => {
        if (derivedFlow === null && flowOverride === null) router.replace("/");
    }, [derivedFlow, flowOverride, router]);

    const nextStep = () => {
        if (!flow) return;
        setDirection(1);
        playSound("navigation.forward");
        setStepIndex((index) => Math.min(index + 1, flow.steps.length - 1));
    };
    const prevStep = () => {
        setDirection(-1);
        playSound("navigation.backward");
        setStepIndex((index) => Math.max(index - 1, 0));
    };

    const updateData = (data: Partial<LearningProfileSetupDraft>) => {
        setFormDraft((prev) => ({ ...prev, ...data }));
    };

    const cancelAdditionalLanguageSetup = async () => {
        const completedProfile = returnLanguage
            ? profiles.find((item) => item.learningLanguage === returnLanguage && item.setupStatus === "completed")
            : profiles.find((item) => item.setupStatus === "completed");
        if (completedProfile) await setLanguage(completedProfile.learningLanguage as LanguageCode);
        clearLanguageSetupReturn();
        router.push("/");
    };

    const saveProfileEdit = async () => {
        if (!user || !editingSection || isSaving) return;
        setIsSaving(true);
        try {
            switch (editingSection) {
                case "name":
                    await updateProfile({ displayName: formData.displayName || user.displayName || "Learner" });
                    break;
                case "birthYear":
                    await updateProfile({ birthYear: formData.birthYear || 2000 });
                    break;
                case "language": {
                    const learningLanguage = formData.learningLanguage as LanguageCode;
                    const existing = profiles.find((item) => item.learningLanguage === learningLanguage);
                    const previousLanguage = language;
                    rememberLanguageSetupReturn(previousLanguage);
                    await setLanguage(learningLanguage);
                    if (existing?.setupStatus === "completed") {
                        clearLanguageSetupReturn();
                        playSound("notification.success");
                        router.push("/");
                        return;
                    }
                    setFormDraft({
                        displayName: formData.displayName,
                        birthYear: formData.birthYear,
                        learningLanguage,
                        proficiencyLevel: -1,
                        interestAreas: [],
                        interests: [],
                        coachStyle: 0,
                        languageArchetype: null,
                        desiredLanguageSelf: { contexts: [], qualities: [] },
                        trainingRhythm: "flow",
                        exposureChannels: ["l2_only"],
                    });
                    setReturnLanguage(previousLanguage);
                    setEditingSection(null);
                    setFlowOverride(ADDITIONAL_LANGUAGE_FLOW);
                    setStepIndex(0);
                    router.replace(`/onboarding?returnTo=${previousLanguage}`);
                    return;
                }
                case "proficiencyLevel":
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        proficiencyLevel: toProficiency(formData.proficiencyLevel),
                    });
                    break;
                case "interestAreas":
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        interestAreas: formData.interestAreas || [],
                    });
                    break;
                case "coachStyle":
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        coachStyle: toCoachStyle(formData.coachStyle),
                    });
                    break;
                case "languageArchetype":
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        languageArchetype: formData.languageArchetype ?? null,
                    });
                    break;
                case "desiredLanguageSelf":
                    if (!isCompleteDesiredLanguageSelf(formData.desiredLanguageSelf || { contexts: [], qualities: [] })) {
                        throw new Error("Choose at least one life context and one personal quality");
                    }
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        desiredLanguageSelf: formData.desiredLanguageSelf as DesiredLanguageSelf,
                    });
                    break;
                case "life":
                    await updateLearningProfile({
                        learningProfileId: learningProfile!.learningProfileId,
                        trainingRhythm: formData.trainingRhythm || "flow",
                        exposureChannels: formData.exposureChannels?.length ? formData.exposureChannels : ["l2_only"],
                    });
                    break;
                case "coachSchedule":
                    await saveCoachSchedule({
                        learningProfileId: learningProfile!.learningProfileId,
                        expectedRevision: currentCoachSchedule?.schedule?.revision,
                        draft: coachScheduleDraft,
                    });
                    break;
            }
            playSound("notification.success");
            router.push("/");
        } catch (error) {
            console.error("Error saving profile:", error);
            playSound("notification.error");
        } finally {
            setIsSaving(false);
        }
    };

    const completeLanguageSetup = async () => {
        if (!user || !flow || flow.kind === "profile_edit" || isSaving) {
            throw new Error("Language setup is not ready to complete");
        }
        setIsSaving(true);
        try {
            if (!isCompleteDesiredLanguageSelf(formData.desiredLanguageSelf || { contexts: [], qualities: [] })) {
                throw new Error("Choose at least one life context and one personal quality");
            }
            let learningProfileId = activeLearningProfile?.learningProfileId;
            if (flow.kind === "first_language") {
                await updateProfile({
                    displayName: formData.displayName || user.displayName || "Learner",
                    birthYear: formData.birthYear || 2000,
                });
                const learningLanguage = formData.learningLanguage as LanguageCode;
                const selectedProfile = profiles.find((item) => item.learningLanguage === learningLanguage)
                    ?? await createLearningProfile({ learningLanguage });
                learningProfileId = selectedProfile?.learningProfileId;
            }
            if (!learningProfileId) throw new Error("No language profile to complete");
            if (flow.kind === "first_language") {
                await saveSettings({ theme, themeColor });
            }
            await completeLearningProfile({
                learningProfileId,
                proficiencyLevel: toProficiency(formData.proficiencyLevel),
                interestAreas: formData.interestAreas || [],
                interests: formData.interests || [],
                coachStyle: toCoachStyle(formData.coachStyle),
                languageArchetype: formData.languageArchetype ?? null,
                desiredLanguageSelf: formData.desiredLanguageSelf as DesiredLanguageSelf,
                trainingRhythm: formData.trainingRhythm || "flow",
                exposureChannels: formData.exposureChannels?.length ? formData.exposureChannels : ["l2_only"],
                voice,
                speed,
                coachSchedule: coachScheduleDraft,
            });
            clearLanguageSetupReturn();
        } catch (error) {
            console.error("Error completing language setup:", error);
            playSound("notification.error");
            throw error;
        } finally {
            setIsSaving(false);
        }
    };

    if (!flow || !currentStep) return null;

    const currentProgress = ((stepIndex + 1) / flow.steps.length) * 100;
    const isEditing = flow.kind === "profile_edit";
    const isAdditionalLanguage = flow.kind === "additional_language";
    const showCoachScheduleDesigner = currentStep === "coachSchedule";
    const showDesiredLanguageSelf = currentStep === "desiredLanguageSelf";
    const languageLabel = isLanguageCode(formData.learningLanguage || "")
        ? LANGUAGES[formData.learningLanguage as LanguageCode].label
        : "your new language";

    if (currentStep === "commitment") {
        return (
            <CommitmentExperience
                name={formData.displayName || user?.displayName || "there"}
                onBack={prevStep}
                onCommit={completeLanguageSetup}
                onComplete={() => router.push("/welcome")}
            />
        );
    }

    if (showCoachScheduleDesigner) {
        const allowance = currentCoachSchedule?.allowance ?? coachPolicy?.scheduleAllowance;
        const editingCompletedProfile = isEditing && activeLearningProfile?.setupStatus === "completed";
        if (!allowance || (editingCompletedProfile && currentCoachSchedule === undefined)) return null;
        const fallbackSchedule = defaultCoachScheduleForAllowance(
            formData.trainingRhythm || "flow",
            allowance,
            currentCoachSchedule?.policy.notificationsEnabled ?? coachPolicy?.effectivePolicy.notificationsEnabled ?? true,
        );
        const initialSchedule = currentCoachSchedule?.schedule ? {
            timeZone: currentCoachSchedule.schedule.timeZone,
            weeklySlots: currentCoachSchedule.schedule.weeklySlots,
            notificationsEnabled: currentCoachSchedule.schedule.notificationsEnabled,
            reminderOffsetMinutes: currentCoachSchedule.schedule.reminderOffsetMinutes,
        } : coachScheduleDraftMatchesAllowance(coachScheduleDraft, allowance)
            ? coachScheduleDraft
            : fallbackSchedule;
        return (
            <CoachScheduleDesigner
                name={formData.displayName || user?.displayName || "there"}
                allowance={allowance}
                initialValue={initialSchedule}
                onExit={isEditing ? () => router.back() : prevStep}
                onSave={async (draft) => {
                    setCoachScheduleDraft(draft);
                    if (!isEditing) {
                        nextStep();
                        return;
                    }
                    if (!activeLearningProfile) throw new Error("No language profile to update");
                    await saveCoachSchedule({
                        learningProfileId: activeLearningProfile.learningProfileId,
                        expectedRevision: currentCoachSchedule?.schedule?.revision,
                        draft,
                    });
                    playSound("notification.success");
                    router.push("/home");
                }}
            />
        );
    }

    return (
        <div className={cn("flex w-full flex-col", showDesiredLanguageSelf ? "pb-0" : "pb-32")}>
            {isEditing && editingSection ? (
                !showCoachScheduleDesigner && <div className="fixed left-0 top-0 z-50 grid w-full grid-cols-[1fr_auto_1fr] items-center border-b border-border/60 bg-background/90 px-3 py-2.5 backdrop-blur-md supports-[backdrop-filter]:bg-background/75 sm:px-5">
                    <Button variant="ghost" size="sm" onClick={() => router.back()} className="w-fit text-muted-foreground">
                        <X className="size-4" />
                        Cancel
                    </Button>
                    <span className="text-sm font-semibold">Edit {PROFILE_EDIT_LABELS[editingSection]}</span>
                    {showDesiredLanguageSelf ? <span /> : (
                        <Button size="sm" onClick={() => void saveProfileEdit()} disabled={isSaving} className="ml-auto">
                            <Save className="size-4" />
                            {isSaving ? "Saving…" : "Save"}
                        </Button>
                    )}
                </div>
            ) : (
                <div className="fixed top-0 left-0 z-50 flex w-full items-center gap-3 bg-background/80 p-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
                    <Progress value={currentProgress} className="h-1 min-w-0 flex-1 bg-muted" />
                    {isAdditionalLanguage && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void cancelAdditionalLanguageSetup()}
                            className="shrink-0 text-muted-foreground hover:text-foreground"
                        >
                            <X className="size-4" />
                            Cancel setup
                        </Button>
                    )}
                </div>
            )}

            <div className={cn("flex flex-col", !showCoachScheduleDesigner && "py-12")}>
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentStep}
                        custom={direction}
                        initial={{ transform: `translateX(${direction * 24}px)`, opacity: 0 }}
                        animate={{ transform: "translateX(0px)", opacity: 1 }}
                        exit={{ transform: `translateX(${direction * -16}px)`, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="w-full"
                    >
                        {currentStep === "name" && <NameStep value={formData.displayName || ""} onChange={(v: string) => updateData({ displayName: v })} onNext={isEditing ? saveProfileEdit : nextStep} />}
                        {currentStep === "birthYear" && <AgeStep name={formData.displayName || ""} value={formData.birthYear || 2000} onChange={(v: number) => updateData({ birthYear: v })} onNext={nextStep} />}
                        {currentStep === "language" && <LanguageStep name={formData.displayName || ""} value={formData.learningLanguage || ""} onChange={(v: string) => updateData({ learningLanguage: v, languageArchetype: null })} />}
                        {currentStep === "proficiencyLevel" && <ProficiencyStep name={formData.displayName || ""} language={formData.learningLanguage || ""} value={formData.proficiencyLevel ?? -1} onChange={(v: number) => updateData({ proficiencyLevel: v })} onNext={nextStep} />}
                        {currentStep === "interestAreas" && <InterestAreaStep name={formData.displayName || ""} value={formData.interestAreas || []} onChange={(v: string[]) => updateData({ interestAreas: v })} />}
                        {currentStep === "interests" && <InterestStep name={formData.displayName || ""} value={formData.interests || []} onChange={(v: string[]) => updateData({ interests: v })} />}
                        {currentStep === "coachStyle" && <CoachStyleStep name={formData.displayName || ""} value={formData.coachStyle || 0} onChange={(v: number) => updateData({ coachStyle: v })} onNext={nextStep} />}
                        {currentStep === "desiredLanguageSelf" && (
                            <DesiredLanguageSelfStep
                                name={formData.displayName || user?.displayName || "there"}
                                languageLabel={languageLabel}
                                value={formData.desiredLanguageSelf || { contexts: [], qualities: [] }}
                                onChange={(desiredLanguageSelf) => updateData({ desiredLanguageSelf })}
                                onBack={isEditing ? undefined : prevStep}
                                onContinue={isEditing ? () => void saveProfileEdit() : nextStep}
                                isSaving={isSaving}
                            />
                        )}
                        {currentStep === "languageArchetype" && <LanguageArchetypeStep language={formData.learningLanguage || ""} value={formData.languageArchetype ?? null} onChange={(languageArchetype) => updateData({ languageArchetype })} />}
                        {currentStep === "life" && <LanguageLifeStep rhythm={formData.trainingRhythm || "flow"} exposure={formData.exposureChannels || ["l2_only"]} onRhythmChange={(value) => updateData({ trainingRhythm: value })} onExposureChange={(value) => updateData({ exposureChannels: value })} />}
                        {currentStep === "appearance" && <AppearanceStep theme={theme} themeColor={themeColor} onThemeChange={setTheme} onThemeColorChange={setThemeColor} />}
                        {currentStep === "voice" && <VoiceStep />}
                        {currentStep === "summary" && <SummaryStep data={formData} coachSchedule={coachScheduleDraft} variant={isAdditionalLanguage ? "additional_language" : "first_language"} onBack={prevStep} onContinue={nextStep} />}
                    </motion.div>
                </AnimatePresence>
            </div>

            {/* Mobile/Desktop Navigation Bar */}
            {!isEditing && !showDesiredLanguageSelf && <div className="fixed bottom-0 left-0 w-full p-6 sm:p-8 z-[100] flex justify-between items-end pointer-events-none">
                {/* Back Button */}
                <div className="pointer-events-auto">
                    {stepIndex > 0 && currentStep !== "summary" && (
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
                        {currentStep !== "summary" && (
                            <motion.div
                                initial={{ scale: 0.94, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.94, opacity: 0 }}
                                key="continue-btn"
                            >
                                <Button
                                    onClick={nextStep}
                                    disabled={
                                        (currentStep === "name" && !formData.displayName) ||
                                        (currentStep === "birthYear" && !formData.birthYear) ||
                                        (currentStep === "language" && !formData.learningLanguage) ||
                                        (currentStep === "proficiencyLevel" && (formData.proficiencyLevel ?? -1) < 0) ||
                                        (currentStep === "interestAreas" && (formData.interestAreas?.length || 0) > 5) ||
                                        (currentStep === "interests" && (formData.interests?.length || 0) > MAX_READING_INTERESTS) ||
                                        (currentStep === "coachStyle" && !formData.coachStyle)
                                    }
                                    size="lg"
                                    className={cn(
                                        "rounded-full h-14 px-8 text-lg font-bold shadow-xl transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]",
                                        (
                                            (currentStep === "name" && formData.displayName) ||
                                            (currentStep === "birthYear" && formData.birthYear) ||
                                            (currentStep === "language" && formData.learningLanguage) ||
                                            (currentStep === "proficiencyLevel" && (formData.proficiencyLevel ?? -1) >= 0) ||
                                            currentStep === "interestAreas" ||
                                            currentStep === "interests" ||
                                            (currentStep === "coachStyle" && formData.coachStyle) ||
                                            currentStep === "languageArchetype" ||
                                            currentStep === "life" ||
                                            currentStep === "appearance" ||
                                            currentStep === "voice"
                                        )
                                            ? cn(
                                                "bg-primary text-primary-foreground shadow-primary/30 opacity-100",
                                                "hover:scale-105 active:scale-95",
                                            )
                                            : cn(
                                                "bg-muted text-muted-foreground opacity-50 grayscale cursor-not-allowed",
                                                "hover:scale-100",
                                            )
                                    )}
                                >
                                    {currentStep === "languageArchetype" && !formData.languageArchetype ? "Skip for now" : "Continue"}
                                    <ArrowRight className="ml-2 w-5 h-5" />
                                </Button>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>}
        </div>
    );
}
