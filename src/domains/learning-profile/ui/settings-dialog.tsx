"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { ArrowLeft, CalendarClock, ChevronRight, Settings, Save, Volume2, Turtle, Rabbit, Globe, Palette, LogOut, User, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { useTheme } from "next-themes";
import { useLanguage, LANGUAGES, LanguageCode } from "@/domains/learning-profile/ui/language-context";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useTTS } from "@/platform/audio/tts-context";
import { VOICES, DEFAULT_VOICE } from "@/platform/audio/tts-config";
import { Speed } from "@/platform/audio/model";
import { PROFICIENCY_LEVELS, COACH_STYLES, INTEREST_AREA_LABELS } from "@/domains/learning-profile/profile-options";
import {
    DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID,
    DESIRED_LANGUAGE_SELF_QUALITY_BY_ID,
    desiredLanguageSelfStatement,
} from "@/domains/learning-profile/desired-language-self";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/constants/features";
import { languageArchetypeFor } from "@/domains/learning-profile/language-archetypes";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import {
    DEFAULT_THEME_COLOR,
    isThemeColor,
    saveThemeColor,
    ThemeColor,
} from "@/platform/browser/theme-colors";
import { AppearancePicker } from "@/platform/browser/appearance-picker";
import { IconTooltip } from "@/components/ui/icon-tooltip";
import { InterestPicker } from "@/domains/learning-profile/ui/interest-picker";
import { interestById } from "@/domains/learning-profile/interests";
import { clearLanguageSetupReturn, rememberLanguageSetupReturn } from "@/domains/learning-profile/onboarding-flow";




function getInitials(name?: string | null, email?: string | null) {
    const source = name || email || "L2";
    const words = source.split(/[\s@._-]+/).filter(Boolean);
    return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "L2";
}

function ProfileEditButton({ label, onClick }: { label: string; onClick: () => void }) {
    return (
        <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onClick}
            aria-label={`Edit ${label}`}
            className="rounded-full text-muted-foreground hover:text-primary"
        >
            <Pencil className="size-3" />
        </Button>
    );
}

export function SettingsDialog({ triggerClassName, trigger }: { triggerClassName?: string; trigger?: ReactNode }) {
    const { theme, setTheme } = useTheme();
    const { language, learningProfileId, profile: activeLearningProfile, profiles, setLanguage } = useLanguage();
    const { voice, setVoice, speed, setSpeed, play, clearCache, getCacheStats } = useTTS();
    const { enabled: soundEffectsEnabled, setEnabled: setSoundEffectsEnabled, playSound } = useSoundEffects();
    const { user, logout } = useAuth();
    const { learner, learningProfile } = useOnboarding();
    const router = useRouter();
    const storedSettings = useQuery(api.domains.identity.settings_interface.get, user ? {} : "skip");
    const saveSettings = useMutation(api.domains.identity.settings_interface.save);
    const updateLearningProfile = useMutation(api.domains.learning_profile.interface.update);
    const [open, setOpen] = useState(false);
    const wasOpen = useRef(false);
    const hydratedSettings = useRef<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [cacheStats, setCacheStats] = useState<{ count: number; estimatedSize: number }>({ count: 0, estimatedSize: 0 });
    const [clearingCache, setClearingCache] = useState(false);

    const handleLanguageChange = async (nextLanguage: LanguageCode) => {
        try {
            const previousLanguage = language;
            rememberLanguageSetupReturn(previousLanguage);
            const nextProfile = await setLanguage(nextLanguage);
            setOpen(false);
            if (nextProfile?.setupStatus !== "completed") {
                router.push(`/onboarding?returnTo=${previousLanguage}`);
            } else {
                clearLanguageSetupReturn();
            }
        } catch (error) {
            clearLanguageSetupReturn();
            console.error("Could not switch language profile", error);
            toast.error("Could not switch language");
        }
    };
    const [editingInterests, setEditingInterests] = useState(false);
    const [interestDraft, setInterestDraft] = useState<string[]>([]);

    // Initial state to revert to if canceled
    const [initialTheme, setInitialTheme] = useState<string | undefined>(undefined);
    const [themeColor, setThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const [initialThemeColor, setInitialThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const [initialVoice, setInitialVoice] = useState<string>(DEFAULT_VOICE);
    const [initialSpeed, setInitialSpeed] = useState<Speed>(Speed.Normal);
    const [initialSoundEffectsEnabled, setInitialSoundEffectsEnabled] = useState(true);

    useEffect(() => {
        if (!storedSettings) return;
        const settingsVersion = `${storedSettings._id}:${storedSettings.updatedAt}`;
        if (hydratedSettings.current === settingsVersion) return;
        hydratedSettings.current = settingsVersion;
        if (storedSettings.theme) setTheme(storedSettings.theme);
        if (typeof storedSettings.soundEffectsEnabled === "boolean") {
            setSoundEffectsEnabled(storedSettings.soundEffectsEnabled);
        }
        const storedThemeColor = isThemeColor(storedSettings.themeColor)
            ? storedSettings.themeColor
            : DEFAULT_THEME_COLOR;
        setThemeColor(storedThemeColor);
    }, [storedSettings, setTheme, setSoundEffectsEnabled]);

    useEffect(() => {
        if (activeLearningProfile?.voice) setVoice(activeLearningProfile.voice);
        if (activeLearningProfile?.speed) setSpeed(activeLearningProfile.speed as Speed);
    }, [activeLearningProfile?.learningProfileId, activeLearningProfile?.voice, activeLearningProfile?.speed, setVoice, setSpeed]);

    // Capture initial state when dialog opens
    useEffect(() => {
        if (open && !wasOpen.current) {
            setInitialTheme(theme);
            setInitialThemeColor(themeColor);
            setInitialVoice(voice);
            setInitialSpeed(speed);
            setInitialSoundEffectsEnabled(soundEffectsEnabled);
            setInterestDraft(learningProfile?.interests ?? []);
            // Load cache stats
            getCacheStats().then(setCacheStats);
        }
        wasOpen.current = open;
    }, [open, theme, themeColor, language, voice, speed, soundEffectsEnabled, getCacheStats, learningProfile?.interests]);

    const handleCancel = () => {
        // Revert immediate changes
        if (initialTheme) setTheme(initialTheme);
        setThemeColor(initialThemeColor);
        saveThemeColor(initialThemeColor);
        setVoice(initialVoice);
        setSpeed(initialSpeed);
        setSoundEffectsEnabled(initialSoundEffectsEnabled);
        setEditingInterests(false);
        setOpen(false);
    };

    const handleInterestSave = async () => {
        setSaving(true);
        try {
            if (!learningProfileId) throw new Error("No active learning profile");
            await updateLearningProfile({ learningProfileId, interests: interestDraft });
            playSound("notification.success");
            toast.success("Reading interests saved");
            setEditingInterests(false);
        } catch (error) {
            console.error("Failed to save reading interests", error);
            playSound("notification.error");
            toast.error("Failed to save interests");
        } finally {
            setSaving(false);
        }
    };

    const handleSave = async () => {
        if (!user) {
            toast.error("You must be logged in to save settings");
            return;
        }

        setSaving(true);
        try {
            await saveSettings({
                theme,
                themeColor,
                soundEffectsEnabled,
            });
            if (!learningProfileId) throw new Error("No active learning profile");
            await updateLearningProfile({ learningProfileId, voice, speed });
            playSound("notification.success");
            toast.success("Settings saved");
            setOpen(false);

        } catch (e) {
            console.error("Failed to save settings", e);
            playSound("notification.error");
            toast.error("Failed to save settings");
        } finally {
            setSaving(false);
        }
    };

    const openProfileEditor = (section: string) => {
        setOpen(false);
        router.push(`/onboarding?edit=${section}`);
    };

    return (
        <Dialog open={open} onOpenChange={(val) => {
            if (!val) handleCancel();
            else setOpen(true);
            }}>
            <DialogTrigger asChild>
                {trigger ?? <Button variant="ghost" size="icon" className={cn("rounded-full", triggerClassName)}>
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Settings</span>
                </Button>}
            </DialogTrigger>
            <DialogContent overlayClassName="max-sm:z-[152]" className="top-auto bottom-0 left-0 z-[153] flex h-[min(680px,92dvh)] max-h-[92dvh] w-full max-w-none translate-x-0 translate-y-0 flex-col overflow-hidden rounded-b-none rounded-t-3xl border-x-0 border-b-0 sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:z-50 sm:h-[min(680px,calc(100dvh-2rem))] sm:max-h-[calc(100dvh-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border">
                <DialogHeader>
                    <DialogTitle>{editingInterests ? "Reading interests" : "Settings"}</DialogTitle>
                </DialogHeader>

                {editingInterests ? (
                    <div className="min-h-0 flex-1 overflow-y-auto py-2 pr-1">
                        <p className="mb-5 text-sm text-muted-foreground">
                            New choices shape future daily readings. Existing readings stay unchanged.
                        </p>
                        <InterestPicker value={interestDraft} onChange={setInterestDraft} compact />
                    </div>
                ) : (
                <Tabs defaultValue="profile" className="flex-1 flex flex-col min-h-0">
                    <TabsList className="grid w-full grid-cols-4 h-11 p-1">
                        <TabsTrigger value="profile" aria-label="Profile settings" className="text-[10px] sm:text-xs py-2 px-1 sm:px-2">
                            <User className="h-4 w-4 sm:h-3.5 sm:w-3.5 sm:mr-1.5" />
                            <span className="hidden sm:inline">Profile</span>
                        </TabsTrigger>
                        <TabsTrigger value="appearance" aria-label="Theme settings" className="text-[10px] sm:text-xs py-2 px-1 sm:px-2">
                            <Palette className="h-4 w-4 sm:h-3.5 sm:w-3.5 sm:mr-1.5" />
                            <span className="hidden sm:inline">Theme</span>
                        </TabsTrigger>
                        <TabsTrigger value="voice" aria-label="Voice settings" className="text-[10px] sm:text-xs py-2 px-1 sm:px-2">
                            <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5 sm:mr-1.5" />
                            <span className="hidden sm:inline">Voice</span>
                        </TabsTrigger>
                        <TabsTrigger value="language" aria-label="Language settings" className="text-[10px] sm:text-xs py-2 px-1 sm:px-2">
                            <Globe className="h-4 w-4 sm:h-3.5 sm:w-3.5 sm:mr-1.5" />
                            <span className="hidden sm:inline">Language</span>
                        </TabsTrigger>
                    </TabsList>

                    {/* Profile Tab */}
                    <TabsContent value="profile" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 duration-150">
                        {learner && learningProfile ? (
                            <div className="space-y-4 px-1">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your Summary</Label>
                                    <div className="flex items-center gap-3 rounded-2xl border border-muted/50 bg-secondary/20 p-3">
                                        <Avatar className="size-12 border border-border shadow-sm">
                                            <AvatarImage src={user?.imageUrl} alt={user?.displayName || user?.email || "User avatar"} />
                                            <AvatarFallback className="text-sm font-semibold">
                                                {getInitials(user?.displayName || learner.displayName, user?.email)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-sm font-bold tracking-tight">
                                                {user?.displayName || learner.displayName}
                                            </div>
                                            <div className="truncate text-xs text-muted-foreground">
                                                {user?.email || "No email available"}
                                            </div>
                                        </div>
                                    </div>
	                                <div className="bg-secondary/20 rounded-[1.5rem] border border-muted/50 p-4 space-y-3 backdrop-blur-sm">
	                                    <div className="flex justify-between items-center gap-3 py-1 border-b border-muted/30">
	                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Name</span>
	                                        <div className="flex items-center gap-1">
	                                            <span className="text-sm font-bold tracking-tight">{learner.displayName}</span>
                                                <ProfileEditButton label="name" onClick={() => openProfileEditor("name")} />
                                            </div>
	                                    </div>
                                        <div className="flex justify-between items-center gap-4 py-1 border-b border-muted/30">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Email</span>
                                            <span className="truncate text-sm font-bold tracking-tight">{user?.email || "Not available"}</span>
                                        </div>
	                                    <div className="flex justify-between items-center gap-3 py-1 border-b border-muted/30">
	                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Born</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-sm font-bold tracking-tight">{learner.birthYear}</span>
                                            <ProfileEditButton label="birth year" onClick={() => openProfileEditor("birthYear")} />
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center gap-3 py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Learning</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-sm font-bold tracking-tight flex items-center gap-2">
                                                <span>{LANGUAGES[learningProfile.learningLanguage as LanguageCode]?.flag}</span>
                                                {LANGUAGES[learningProfile.learningLanguage as LanguageCode]?.label}
                                            </span>
                                            <ProfileEditButton label="learning language" onClick={() => openProfileEditor("language")} />
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center gap-3 py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Proficiency</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-sm font-bold tracking-tight">
                                                {PROFICIENCY_LEVELS.find(l => l.id === learningProfile.proficiencyLevel)?.title || "Not selected"}
                                            </span>
                                            <ProfileEditButton label="proficiency" onClick={() => openProfileEditor("proficiencyLevel")} />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2 py-1 border-b border-muted/30">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Domains</span>
                                            <ProfileEditButton label="interest areas" onClick={() => openProfileEditor("interestAreas")} />
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {learningProfile.interestAreas.map(id => (
                                                <div key={id} className="px-2.5 py-0.5 bg-background/50 rounded-full text-[10px] border border-muted/50 font-medium">
                                                    {INTEREST_AREA_LABELS[id]?.icon} {INTEREST_AREA_LABELS[id]?.label}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2 py-1 border-b border-muted/30">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Reading interests</span>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                className="h-7 gap-1.5 rounded-full px-2 text-[10px]"
                                                onClick={() => {
                                                    setInterestDraft(learningProfile.interests);
                                                    setEditingInterests(true);
                                                }}
                                            >
                                                <Pencil className="size-3" />
                                                Edit
                                            </Button>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5">
                                            {learningProfile.interests.length ? learningProfile.interests.map((id) => {
                                                const interest = interestById(id);
                                                return interest ? (
                                                    <div key={id} className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[10px] font-medium">
                                                        {interest.emoji} {interest.label}
                                                    </div>
                                                ) : null;
                                            }) : (
                                                <span className="text-xs text-muted-foreground">Using your interest areas until you choose specific interests.</span>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center gap-3 py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Voice Persona</span>
                                        <div className="flex items-center gap-1">
                                            <span className="text-sm font-bold tracking-tight flex items-center gap-2">
                                                <span>{COACH_STYLES.find(p => p.id === learningProfile.coachStyle)?.icon}</span>
                                                {COACH_STYLES.find(p => p.id === learningProfile.coachStyle)?.title || "Regular"}
                                            </span>
                                            <ProfileEditButton label="coach style" onClick={() => openProfileEditor("coachStyle")} />
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-2 py-1 border-b border-muted/30">
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Your {LANGUAGES[language].label} self</span>
                                            <ProfileEditButton label="language self" onClick={() => openProfileEditor("desiredLanguageSelf")} />
                                        </div>
                                        <p className="text-xs font-medium leading-5">
                                            {desiredLanguageSelfStatement(LANGUAGES[language].label, learningProfile.desiredLanguageSelf)}
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {learningProfile.desiredLanguageSelf.contexts.map((id) => (
                                                <div key={id} className="px-2.5 py-0.5 bg-primary/10 rounded-full text-[10px] border border-primary/20 font-medium text-primary">
                                                    {DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id].emoji} {DESIRED_LANGUAGE_SELF_CONTEXT_BY_ID[id].label}
                                                </div>
                                            ))}
                                            {learningProfile.desiredLanguageSelf.qualities.map((id) => (
                                                <div key={id} className="px-2.5 py-0.5 bg-muted rounded-full text-[10px] border border-border font-medium">
                                                    {DESIRED_LANGUAGE_SELF_QUALITY_BY_ID[id].label}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    {FEATURES.LANGUAGE_ARCHETYPES_ENABLED && (
                                        <div className="flex items-center justify-between gap-3 border-b border-muted/30 py-2">
                                            <div>
                                                <span className="block text-[10px] font-semibold uppercase text-muted-foreground">Your expression style</span>
                                                <span className="text-sm font-medium">{languageArchetypeFor(language, learningProfile.languageArchetype)?.name ?? "Still discovering"}</span>
                                            </div>
                                            <ProfileEditButton label="expression style" onClick={() => openProfileEditor("languageArchetype")} />
                                        </div>
                                    )}
                                    <div className="flex items-center justify-between gap-3 py-1">
                                        <div>
                                            <span className="block text-[10px] text-muted-foreground uppercase font-semibold">Language life</span>
                                            <span className="text-xs text-muted-foreground">
                                                {learningProfile.trainingRhythm === "pulse" ? "Pulse" : learningProfile.trainingRhythm === "immersion" ? "Immersion" : "Flow"}
                                                {` · ${learningProfile.exposureChannels.length || 1} exposure ${learningProfile.exposureChannels.length === 1 ? "source" : "sources"}`}
                                            </span>
                                        </div>
                                        <ProfileEditButton label="language life" onClick={() => openProfileEditor("life")} />
                                    </div>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() => openProfileEditor("coachSchedule")}
                                        className="h-auto w-full justify-between gap-3 border-t border-muted/30 px-1 py-3 text-left hover:bg-background/50"
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                                                <CalendarClock className="size-4" />
                                            </span>
                                            <span className="min-w-0">
                                                <span className="block text-sm font-semibold">Coach schedule</span>
                                                <span className="block text-xs font-normal text-muted-foreground">Weekly times and email reminders</span>
                                            </span>
                                        </div>
                                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full py-8 text-center space-y-4">
                                <p className="text-sm text-muted-foreground">Complete your profile to see your summary!</p>
                                <Button className="rounded-full" onClick={() => router.push('/onboarding')}>Get Started</Button>
                            </div>
                        )}
                    </TabsContent>


                    {/* Appearance Tab */}
                    <TabsContent value="appearance" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 duration-150">
                        <AppearancePicker theme={theme} themeColor={themeColor} onThemeChange={setTheme} onThemeColorChange={setThemeColor} />
	                    </TabsContent>

                    {/* Voice Tab */}
                    <TabsContent value="voice" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 duration-150">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Sound</Label>
                            <div className="flex items-center justify-between gap-4 rounded-lg bg-secondary/20 p-3">
                                <div className="min-w-0">
                                    <div className="text-sm font-medium">Sensory feedback</div>
                                    <p className="text-xs text-muted-foreground">
                                        L2 semantic palette · precise controls, airy surfaces, warm progress, and restrained warnings.
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-1">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        disabled={!soundEffectsEnabled}
                                        onClick={() => playSound("notification.success")}
                                        className="h-8 gap-1.5 px-2 text-xs"
                                    >
                                        <Volume2 className="size-3.5" />
                                        Preview
                                    </Button>
                                    <Switch
                                        checked={soundEffectsEnabled}
                                        onCheckedChange={(checked) => {
                                            setSoundEffectsEnabled(checked);
                                        }}
                                        aria-label="Toggle sound effects"
                                    />
                                </div>
                            </div>
                        </div>

                        <fieldset className="space-y-3">
                            <legend className="text-sm font-medium">Select Voice</legend>
                            <div className="grid grid-cols-1 gap-2" role="radiogroup">
                                {VOICES.map((v) => (
                                    <div
                                        key={v.id}
                                        className={cn(
                                            "flex items-center justify-between rounded-lg border p-3 transition-[background-color,border-color,box-shadow] duration-[var(--duration-fast)]",
                                            voice === v.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
                                        )}
                                    >
                                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                            <input
                                                type="radio"
                                                name="settings-voice"
                                                value={v.id}
                                                checked={voice === v.id}
                                                onChange={() => setVoice(v.id)}
                                                className="size-4 accent-primary"
                                            />
                                            <div>
                                                <div className="font-medium text-sm">{v.label}</div>
                                                <div className="text-xs text-muted-foreground">{v.gender} • {v.description}</div>
                                            </div>
                                        </label>
                                        <IconTooltip label={`Preview ${v.label}`}>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                                onClick={() => play("Ciao, piacere di conoscerti")}
                                                aria-label={`Preview ${v.label}`}
                                            >
                                                <Volume2 className="h-4 w-4" />
                                            </Button>
                                        </IconTooltip>
                                    </div>
                                ))}
                            </div>
                        </fieldset>

                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Default Speed</Label>
                            <div className="flex bg-secondary/20 p-1 rounded-lg">
                                <Button
                                    variant={speed === Speed.Slow ? "default" : "ghost"}
                                    onClick={() => setSpeed(Speed.Slow)}
                                    className="flex-1 rounded-md"
                                    size="sm"
                                >
                                    <Turtle className="h-4 w-4 mr-2" /> Slow
                                </Button>
                                <Button
                                    variant={speed === Speed.Normal ? "default" : "ghost"}
                                    onClick={() => setSpeed(Speed.Normal)}
                                    className="flex-1 rounded-md"
                                    size="sm"
                                >
                                    <Rabbit className="h-4 w-4 mr-2" /> Normal
                                </Button>
                            </div>
                        </div>

                        {/* Cache Management */}
                        <div className="space-y-3 pt-2 border-t">
                            <Label className="text-sm font-medium">Audio Cache</Label>
                            <div className="bg-secondary/20 p-3 rounded-lg space-y-2">
                                <div className="flex justify-between text-xs">
                                    <span className="text-muted-foreground">Cached Pronunciations:</span>
                                    <span className="font-medium">{cacheStats.count}</span>
                                </div>
                                <div className="flex justify-between text-xs">
                                    <span className="text-muted-foreground">Storage Used:</span>
                                    <span className="font-medium">
                                        {(cacheStats.estimatedSize / 1024 / 1024).toFixed(2)} MB
                                    </span>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="w-full mt-2"
                                    onClick={async () => {
                                        setClearingCache(true);
                                        await clearCache();
                                        const newStats = await getCacheStats();
                                        setCacheStats(newStats);
                                        toast.success("Cache cleared");
                                        setClearingCache(false);
                                    }}
                                    disabled={clearingCache || cacheStats.count === 0}
                                >
                                    {clearingCache ? "Clearing..." : "Clear Cache"}
                                </Button>
                            </div>
                        </div>
                    </TabsContent>

                    {/* Language Tab */}
                    <TabsContent value="language" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 duration-150">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Language Workspace</Label>
                            <div className="bg-secondary/20 p-4 rounded-lg">
                                <Select value={language} onValueChange={(value) => void handleLanguageChange(value as LanguageCode)}>
                                    <SelectTrigger className="w-full bg-background border-none shadow-sm">
                                        <SelectValue>
                                            <span className="mr-2 text-xl">{LANGUAGES[language].flag}</span>
                                            {LANGUAGES[language].label}
                                        </SelectValue>
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
                                            <SelectItem key={code} value={code} className="py-3">
                                                <span className="mr-2 text-xl">{LANGUAGES[code].flag}</span>
                                                {LANGUAGES[code].label}
                                                {profiles.find((profile) => profile.learningLanguage === code)?.setupStatus !== "completed" && (
                                                    <span className="ml-2 text-xs text-muted-foreground">Set up</span>
                                                )}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-[10px] text-muted-foreground mt-2 px-1">
                                    Each language has its own learning profile, history, and settings.
                                </p>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
                )}

                {editingInterests ? (
                    <DialogFooter className="flex-row items-center justify-between gap-2 border-t pt-4">
                        <Button variant="ghost" size="sm" onClick={() => setEditingInterests(false)}>
                            <ArrowLeft className="mr-2 size-4" />
                            Back
                        </Button>
                        <Button size="sm" onClick={handleInterestSave} disabled={saving}>
                            <Save className="mr-2 size-4" />
                            {saving ? "Saving…" : "Save interests"}
                        </Button>
                    </DialogFooter>
                ) : (
                <DialogFooter className="pt-4 border-t flex items-center justify-between sm:justify-between w-full gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => {
                            logout();
                            setOpen(false);
                        }}
                    >
                        <LogOut className="mr-2 h-4 w-4 text-destructive" />
                        Log Out
                    </Button>
                    <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleCancel}>Cancel</Button>
                        <Button size="sm" onClick={handleSave} disabled={saving}>
                            <Save className="mr-2 h-4 w-4" />
                            {saving ? "Saving..." : "Save Preferences"}
                        </Button>
                    </div>
                </DialogFooter>
                )}
                {!editingInterests && (
                    <div className="flex shrink-0 items-center justify-center gap-2 text-xs text-muted-foreground">
                        <span>Made by</span>
                        <Image src="/brand/ooof-labs/ooof-labs-petrol.svg" alt="ooof labs" width={573} height={173} className="h-auto w-36 dark:hidden" />
                        <Image src="/brand/ooof-labs/ooof-labs-white.svg" alt="ooof labs" width={573} height={173} className="hidden h-auto w-36 dark:block" />
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
