"use client";

import { useState, useEffect, useRef } from "react";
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
import { Settings, Moon, Sun, Laptop, Save, Volume2, Turtle, Rabbit, Globe, Palette, LogOut, User, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOnboarding } from "@/components/onboarding-provider";
import { useTheme } from "next-themes";
import { useLanguage, LANGUAGES, LanguageCode } from "@/components/language-context";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useTTS } from "@/components/tts-context";
import { VOICES, DEFAULT_VOICE } from "@/lib/tts-config";
import { Speed } from "@/types";
import { PROFICIENCY_LEVELS, PERSONAS, MISSIONS, DOMAIN_LABELS } from "@/constants/onboarding";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-context";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { useSoundEffects } from "@/components/sound-effects-provider";
import {
    DEFAULT_THEME_COLOR,
    isThemeColor,
    saveThemeColor,
    THEME_COLORS,
    ThemeColor,
} from "@/constants/theme-colors";




function getInitials(name?: string | null, email?: string | null) {
    const source = name || email || "L2";
    const words = source.split(/[\s@._-]+/).filter(Boolean);
    return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("") || "L2";
}

export function SettingsDialog({ triggerClassName }: { triggerClassName?: string }) {
    const { theme, setTheme } = useTheme();
    const { language, setLanguage } = useLanguage();
    const { voice, setVoice, speed, setSpeed, play, clearCache, getCacheStats } = useTTS();
    const { enabled: soundEffectsEnabled, setEnabled: setSoundEffectsEnabled, playSound } = useSoundEffects();
    const { user, logout } = useAuth();
    const { profile } = useOnboarding();
    const router = useRouter();
    const storedSettings = useQuery(api.settings.get, user ? {} : "skip");
    const saveSettings = useMutation(api.settings.save);
    const [open, setOpen] = useState(false);
    const wasOpen = useRef(false);
    const [saving, setSaving] = useState(false);
    const [cacheStats, setCacheStats] = useState<{ count: number; estimatedSize: number }>({ count: 0, estimatedSize: 0 });
    const [clearingCache, setClearingCache] = useState(false);

    // Initial state to revert to if canceled
    const [initialTheme, setInitialTheme] = useState<string | undefined>(undefined);
    const [themeColor, setThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const [initialThemeColor, setInitialThemeColor] = useState<ThemeColor>(DEFAULT_THEME_COLOR);
    const [initialLanguage, setInitialLanguage] = useState<LanguageCode>("it");
    const [initialVoice, setInitialVoice] = useState<string>(DEFAULT_VOICE);
    const [initialSpeed, setInitialSpeed] = useState<Speed>(Speed.Normal);
    const [initialSoundEffectsEnabled, setInitialSoundEffectsEnabled] = useState(true);

    useEffect(() => {
        if (!storedSettings) return;
        if (storedSettings.voice) setVoice(storedSettings.voice);
        if (storedSettings.speed) setSpeed(storedSettings.speed as Speed);
        if (storedSettings.language) setLanguage(storedSettings.language as LanguageCode);
        if (storedSettings.theme) setTheme(storedSettings.theme);
        if (typeof storedSettings.soundEffectsEnabled === "boolean") {
            setSoundEffectsEnabled(storedSettings.soundEffectsEnabled);
        }
        const storedThemeColor = isThemeColor(storedSettings.themeColor)
            ? storedSettings.themeColor
            : DEFAULT_THEME_COLOR;
        setThemeColor(storedThemeColor);
        saveThemeColor(storedThemeColor);
    }, [storedSettings, setVoice, setSpeed, setLanguage, setTheme, setSoundEffectsEnabled]);

    // Capture initial state when dialog opens
    useEffect(() => {
        if (open && !wasOpen.current) {
            setInitialTheme(theme);
            setInitialThemeColor(themeColor);
            setInitialLanguage(language);
            setInitialVoice(voice);
            setInitialSpeed(speed);
            setInitialSoundEffectsEnabled(soundEffectsEnabled);
            // Load cache stats
            getCacheStats().then(setCacheStats);
        }
        wasOpen.current = open;
    }, [open, theme, themeColor, language, voice, speed, soundEffectsEnabled, getCacheStats]);

    const handleCancel = () => {
        // Revert immediate changes
        if (initialTheme) setTheme(initialTheme);
        setThemeColor(initialThemeColor);
        saveThemeColor(initialThemeColor);
        setLanguage(initialLanguage);
        setVoice(initialVoice);
        setSpeed(initialSpeed);
        setSoundEffectsEnabled(initialSoundEffectsEnabled);
        setOpen(false);
    };

    const handleSave = async () => {
        if (!user) {
            toast.error("You must be logged in to save settings");
            return;
        }

        setSaving(true);
        try {
            await saveSettings({
                voice,
                speed,
                language,
                theme,
                themeColor,
                soundEffectsEnabled,
            });
            toast.success("Settings saved");
            setOpen(false);

            // Reload if language changed
            if (language !== initialLanguage) {
                window.location.reload();
            }
        } catch (e) {
            console.error("Failed to save settings", e);
            toast.error("Failed to save settings");
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(val) => {
            if (!val) handleCancel();
            else setOpen(true);
            }}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className={cn("rounded-full", triggerClassName)}>
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Settings</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="flex h-[min(680px,calc(100dvh-2rem))] max-h-[calc(100dvh-2rem)] flex-col overflow-hidden sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Settings</DialogTitle>
                </DialogHeader>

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
                    <TabsContent value="profile" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
                        {profile ? (
                            <div className="space-y-4 px-1">
                                <div className="flex items-center justify-between">
                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Your Summary</Label>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-8 gap-2 text-xs rounded-full hover:bg-primary/10 hover:text-primary transition-colors"
                                        onClick={() => {
                                            router.push('/onboarding');
                                            setOpen(false);
                                        }}
	                                    >
	                                        <Pencil className="h-3 w-3" />
	                                        Edit
	                                    </Button>
	                                </div>
                                    <div className="flex items-center gap-3 rounded-2xl border border-muted/50 bg-secondary/20 p-3">
                                        <Avatar className="size-12 border border-border shadow-sm">
                                            <AvatarImage src={user?.imageUrl} alt={user?.displayName || user?.email || "User avatar"} />
                                            <AvatarFallback className="text-sm font-semibold">
                                                {getInitials(user?.displayName || profile.displayName, user?.email)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0 flex-1">
                                            <div className="truncate text-sm font-bold tracking-tight">
                                                {user?.displayName || profile.displayName}
                                            </div>
                                            <div className="truncate text-xs text-muted-foreground">
                                                {user?.email || "No email available"}
                                            </div>
                                        </div>
                                    </div>
	                                <div className="bg-secondary/20 rounded-[1.5rem] border border-muted/50 p-4 space-y-3 backdrop-blur-sm">
	                                    <div className="flex justify-between items-center py-1 border-b border-muted/30">
	                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Name</span>
	                                        <span className="text-sm font-bold tracking-tight">{profile.displayName}</span>
	                                    </div>
                                        <div className="flex justify-between items-center gap-4 py-1 border-b border-muted/30">
                                            <span className="text-[10px] text-muted-foreground uppercase font-semibold">Email</span>
                                            <span className="truncate text-sm font-bold tracking-tight">{user?.email || "Not available"}</span>
                                        </div>
	                                    <div className="flex justify-between items-center py-1 border-b border-muted/30">
	                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Born</span>
                                        <span className="text-sm font-bold tracking-tight">{profile.birthYear}</span>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Learning</span>
                                        <span className="text-sm font-bold tracking-tight flex items-center gap-2">
                                            <span>{LANGUAGES[profile.targetLanguage as LanguageCode]?.flag}</span>
                                            {LANGUAGES[profile.targetLanguage as LanguageCode]?.label}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Proficiency</span>
                                        <span className="text-sm font-bold tracking-tight">
                                            {PROFICIENCY_LEVELS.find(l => l.id === profile.proficiency)?.title || "Not selected"}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-2 py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Domains</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {profile.domains?.map(id => (
                                                <div key={id} className="px-2.5 py-0.5 bg-background/50 rounded-full text-[10px] border border-muted/50 font-medium">
                                                    {DOMAIN_LABELS[id]?.icon} {DOMAIN_LABELS[id]?.label}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center py-1 border-b border-muted/30">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Voice Persona</span>
                                        <span className="text-sm font-bold tracking-tight flex items-center gap-2">
                                            <span>{PERSONAS.find(p => p.id === profile.persona)?.icon}</span>
                                            {PERSONAS.find(p => p.id === profile.persona)?.title || "Regular"}
                                        </span>
                                    </div>
                                    <div className="flex flex-col gap-2 py-1">
                                        <span className="text-[10px] text-muted-foreground uppercase font-semibold">Missions</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {profile.missions?.map(id => {
                                                const mission = MISSIONS.find(m => m.id === id);
                                                return mission ? (
                                                    <div key={id} className="px-2.5 py-0.5 bg-primary/10 rounded-full text-[10px] border border-primary/20 font-medium text-primary">
                                                        {mission.icon} {mission.title}
                                                    </div>
                                                ) : null;
                                            })}
                                        </div>
                                    </div>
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
                    <TabsContent value="appearance" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Mode</Label>
	                            <div className="flex items-center gap-2 bg-secondary/20 p-3 rounded-lg">
	                                <Button
	                                    variant={theme === 'light' ? 'default' : 'outline'}
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => setTheme('light')}
                                >
                                    <Sun className="mr-2 h-4 w-4" /> Light
                                </Button>
                                <Button
                                    variant={theme === 'dark' ? 'default' : 'outline'}
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => setTheme('dark')}
                                >
                                    <Moon className="mr-2 h-4 w-4" /> Dark
                                </Button>
                                <Button
                                    variant={theme === 'system' ? 'default' : 'outline'}
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => setTheme('system')}
                                >
                                    <Laptop className="mr-2 h-4 w-4" /> System
	                                </Button>
	                            </div>
	                        </div>
                            <div className="space-y-3">
                                <Label className="text-sm font-medium">Color</Label>
                                <div className="flex items-center gap-3 rounded-lg bg-secondary/20 p-3">
                                    {THEME_COLORS.map((color) => {
                                        const selected = themeColor === color.id;
                                        return (
                                            <button
                                                key={color.id}
                                                type="button"
                                                aria-label={`${color.label} theme color`}
                                                title={color.label}
                                                className={cn(
                                                    "relative flex size-9 items-center justify-center rounded-full border transition-all hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                                    selected ? "border-foreground shadow-sm" : "border-border"
                                                )}
                                                onClick={() => {
                                                    setThemeColor(color.id);
                                                    saveThemeColor(color.id);
                                                }}
                                            >
                                                <span
                                                    className="size-6 rounded-full border border-black/10 dark:border-white/15"
                                                    style={{ backgroundColor: color.swatch }}
                                                />
                                                {selected && (
                                                    <span className="absolute inset-1 rounded-full border-2 border-background" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                <p className="px-1 text-[10px] text-muted-foreground">
                                    Changes preview instantly and are saved with your settings.
                                </p>
                            </div>
	                    </TabsContent>

                    {/* Voice Tab */}
                    <TabsContent value="voice" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Sound Effects</Label>
                            <div className="flex items-center justify-between gap-4 rounded-lg bg-secondary/20 p-3">
                                <div className="min-w-0">
                                    <div className="text-sm font-medium">Tactile feedback</div>
                                    <p className="text-xs text-muted-foreground">
                                        Subtle sounds for practice, saving, navigation, and completion.
                                    </p>
                                </div>
                                <Switch
                                    checked={soundEffectsEnabled}
                                    onCheckedChange={(checked) => {
                                        setSoundEffectsEnabled(checked);
                                        if (checked) playSound("ui.tap");
                                    }}
                                    aria-label="Toggle sound effects"
                                />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Select Voice</Label>
                            <div className="grid grid-cols-1 gap-2">
                                {VOICES.map((v) => (
                                    <div
                                        key={v.id}
                                        className={cn(
                                            "flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-muted/50 transition-all",
                                            voice === v.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"
                                        )}
                                        onClick={() => setVoice(v.id)}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn("w-4 h-4 rounded-full border border-primary flex items-center justify-center", voice === v.id ? "bg-primary" : "bg-transparent")}>
                                                {voice === v.id && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
                                            </div>
                                            <div>
                                                <div className="font-medium text-sm">{v.label}</div>
                                                <div className="text-xs text-muted-foreground">{v.gender} • {v.description}</div>
                                            </div>
                                        </div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                play("Ciao, piacere di conoscerti");
                                            }}
                                        >
                                            <Volume2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>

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
                    <TabsContent value="language" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Language Workspace</Label>
                            <div className="bg-secondary/20 p-4 rounded-lg">
                                <Select value={language} onValueChange={(v) => setLanguage(v as LanguageCode)}>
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
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <p className="text-[10px] text-muted-foreground mt-2 px-1">
                                    Switching languages will reload the application.
                                </p>
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>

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
            </DialogContent>
        </Dialog>
    );
}
