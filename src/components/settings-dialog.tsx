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
import { Label } from "@/components/ui/label";
import { Settings, Moon, Sun, Laptop, Save } from "lucide-react";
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

export function SettingsDialog() {
    const { theme, setTheme } = useTheme();
    const { language, setLanguage } = useLanguage();
    const [open, setOpen] = useState(false);

    // Initial state to revert to if canceled
    const [initialTheme, setInitialTheme] = useState<string | undefined>(undefined);
    const [initialLanguage, setInitialLanguage] = useState<LanguageCode>("it");

    // Capture initial state when dialog opens
    useEffect(() => {
        if (open) {
            setInitialTheme(theme);
            setInitialLanguage(language);
        } else {
            // When closing (if not saved via handleSave), we might need to revert?
            // Actually, better to handle revert explicitly on "Cancel" or "InteractOutside".
            // If "Save" is clicked, we just close. 
        }
    }, [open]);

    const handleCancel = () => {
        // Revert immediate changes
        if (initialTheme) setTheme(initialTheme);
        setLanguage(initialLanguage);
        setOpen(false);
    };

    const handleSave = () => {
        // Changes are already applied (previewed), just close and maybe reload for language
        setOpen(false);
        toast.success("Settings saved");

        // Reload if language changed (user request)
        if (language !== initialLanguage) {
            window.location.reload();
        }
    };

    const handleThemeChange = (newTheme: string) => {
        setTheme(newTheme); // Apply immediately for preview
    };

    const handleLanguageChange = (newLang: LanguageCode) => {
        setLanguage(newLang); // Apply immediately for preview (might not fully work without reload, but context updates)
    };

    return (
        <Dialog open={open} onOpenChange={(val) => {
            if (!val) handleCancel(); // treat interacting outside as cancel
            else setOpen(true);
        }}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                    <Settings className="h-5 w-5" />
                    <span className="sr-only">Settings</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Settings</DialogTitle>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    {/* Theme Section */}
                    <div className="space-y-3">
                        <Label className="text-base font-medium">Appearance</Label>
                        <div className="flex items-center gap-4 bg-secondary/20 p-4 rounded-lg">
                            <Button
                                variant={theme === 'light' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => handleThemeChange('light')}
                            >
                                <Sun className="mr-2 h-4 w-4" /> Light
                            </Button>
                            <Button
                                variant={theme === 'dark' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => handleThemeChange('dark')}
                            >
                                <Moon className="mr-2 h-4 w-4" /> Dark
                            </Button>
                            <Button
                                variant={theme === 'system' ? 'default' : 'outline'}
                                size="sm"
                                className="flex-1"
                                onClick={() => handleThemeChange('system')}
                            >
                                <Laptop className="mr-2 h-4 w-4" /> System
                            </Button>
                        </div>
                    </div>

                    {/* Language Section */}
                    <div className="space-y-3">
                        <Label className="text-base font-medium">Language Workspace</Label>
                        <div className="bg-secondary/20 p-4 rounded-lg">
                            <Select value={language} onValueChange={(v) => handleLanguageChange(v as LanguageCode)}>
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

                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={handleCancel}>Cancel</Button>
                    <Button onClick={handleSave}>
                        <Save className="mr-2 h-4 w-4" /> Save Preferences
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
