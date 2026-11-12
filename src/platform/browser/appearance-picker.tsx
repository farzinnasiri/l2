"use client";

import { Laptop, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { saveThemeColor, THEME_COLORS, ThemeColor } from "@/platform/browser/theme-colors";
import { useSoundEffects } from "@/platform/sensory/sound-effects";

interface AppearancePickerProps {
    theme: string | undefined;
    themeColor: ThemeColor;
    onThemeChange: (theme: string) => void;
    onThemeColorChange: (color: ThemeColor) => void;
}

export function AppearancePicker({ theme, themeColor, onThemeChange, onThemeColorChange }: AppearancePickerProps) {
    const { playSound } = useSoundEffects();
    return (
        <div className="space-y-6">
            <div className="space-y-3">
                <Label className="text-sm font-medium">Mode</Label>
                <div className="flex items-center gap-2 rounded-lg bg-secondary/20 p-3">
                    {[
                        { id: "light", label: "Light", Icon: Sun },
                        { id: "dark", label: "Dark", Icon: Moon },
                        { id: "system", label: "System", Icon: Laptop },
                    ].map(({ id, label, Icon }) => (
                        <Button
                            key={id}
                            type="button"
                            variant={theme === id ? "default" : "outline"}
                            size="sm"
                            sound={theme === id ? false : "interaction.toggle"}
                            className="flex-1"
                            onClick={() => onThemeChange(id)}
                        >
                            <Icon className="mr-2 h-4 w-4" /> {label}
                        </Button>
                    ))}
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
                                    "relative flex size-10 items-center justify-center rounded-full border transition-[border-color,box-shadow] duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                    selected ? "border-foreground shadow-sm" : "border-border",
                                )}
                                onClick={() => {
                                    if (!selected) playSound("interaction.toggle");
                                    onThemeColorChange(color.id);
                                    saveThemeColor(color.id);
                                }}
                            >
                                <span className="size-6 rounded-full border border-black/10 dark:border-white/15" style={{ backgroundColor: color.swatch }} />
                                {selected && <span className="absolute inset-1 rounded-full border-2 border-background" />}
                            </button>
                        );
                    })}
                </div>
                <p className="px-1 text-[11px] text-muted-foreground">Changes preview instantly and are saved when you continue.</p>
            </div>
        </div>
    );
}
