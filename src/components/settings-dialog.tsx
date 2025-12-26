"use client";

import { useState, useEffect } from "react";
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
import { Settings, Moon, Sun, Laptop, Save, Volume2, Turtle, Rabbit, Globe, Palette } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth-context";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export function SettingsDialog() {
    const { theme, setTheme } = useTheme();
    const { language, setLanguage } = useLanguage();
    const { voice, setVoice, speed, setSpeed, play, clearCache, getCacheStats } = useTTS();
    const { user } = useAuth();
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [cacheStats, setCacheStats] = useState<{ count: number; estimatedSize: number }>({ count: 0, estimatedSize: 0 });
    const [clearingCache, setClearingCache] = useState(false);

    // Initial state to revert to if canceled
    const [initialTheme, setInitialTheme] = useState<string | undefined>(undefined);
    const [initialLanguage, setInitialLanguage] = useState<LanguageCode>("it");
    const [initialVoice, setInitialVoice] = useState<string>(DEFAULT_VOICE);
    const [initialSpeed, setInitialSpeed] = useState<Speed>(Speed.Normal);

    // Load settings from Firestore on mount
    useEffect(() => {
        if (!user) return;
        const loadSettings = async () => {
            try {
                const docRef = doc(db, "users", user.uid, "settings", "preferences");
                const snap = await getDoc(docRef);
                if (snap.exists()) {
                    const data = snap.data();
                    if (data.voice) setVoice(data.voice);
                    if (data.speed) setSpeed(data.speed as Speed);
                    if (data.language) setLanguage(data.language as LanguageCode);
                    if (data.theme) setTheme(data.theme);
                }
            } catch (e) {
                console.error("Failed to load settings", e);
            }
        };
        loadSettings();
    }, [user]);

    // Capture initial state when dialog opens
    useEffect(() => {
        if (open) {
            setInitialTheme(theme);
            setInitialLanguage(language);
            setInitialVoice(voice);
            setInitialSpeed(speed);
            // Load cache stats
            getCacheStats().then(setCacheStats);
        }
    }, [open, theme, language, voice, speed, getCacheStats]);

    const handleCancel = () => {
        // Revert immediate changes
        if (initialTheme) setTheme(initialTheme);
        setLanguage(initialLanguage);
        setVoice(initialVoice);
        setSpeed(initialSpeed);
        setOpen(false);
    };

    const handleSave = async () => {
        if (!user) {
            toast.error("You must be logged in to save settings");
            return;
        }

        setSaving(true);
        try {
            await setDoc(doc(db, "users", user.uid, "settings", "preferences"), {
                voice,
                speed,
                language,
                theme,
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
                <Button variant="ghost" size="icon" className="rounded-full">
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Settings</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md h-[520px] flex flex-col overflow-hidden">
                <DialogHeader>
                    <DialogTitle>Settings</DialogTitle>
                </DialogHeader>

                <Tabs defaultValue="appearance" className="flex-1 flex flex-col min-h-0">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="appearance" className="text-xs">
                            <Palette className="h-3.5 w-3.5 mr-1.5" />
                            Appearance
                        </TabsTrigger>
                        <TabsTrigger value="voice" className="text-xs">
                            <Volume2 className="h-3.5 w-3.5 mr-1.5" />
                            Voice
                        </TabsTrigger>
                        <TabsTrigger value="language" className="text-xs">
                            <Globe className="h-3.5 w-3.5 mr-1.5" />
                            Language
                        </TabsTrigger>
                    </TabsList>

                    {/* Appearance Tab */}
                    <TabsContent value="appearance" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
                        <div className="space-y-3">
                            <Label className="text-sm font-medium">Theme</Label>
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
                    </TabsContent>

                    {/* Voice Tab */}
                    <TabsContent value="voice" className="flex-1 overflow-y-auto py-4 space-y-4 data-[state=active]:animate-in data-[state=active]:fade-in-0 data-[state=active]:slide-in-from-left-2 duration-200">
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
                            <Label className="text-sm font-medium">Speed</Label>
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

                <DialogFooter className="pt-4 border-t">
                    <Button variant="outline" onClick={handleCancel}>Cancel</Button>
                    <Button onClick={handleSave} disabled={saving}>
                        <Save className="mr-2 h-4 w-4" />
                        {saving ? "Saving..." : "Save Preferences"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
