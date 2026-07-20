"use client";

import { AppearancePicker } from "@/platform/browser/appearance-picker";
import { ThemeColor } from "@/platform/browser/theme-colors";

interface AppearanceStepProps {
    theme: string | undefined;
    themeColor: ThemeColor;
    onThemeChange: (theme: string) => void;
    onThemeColorChange: (color: ThemeColor) => void;
}

export function AppearanceStep(props: AppearanceStepProps) {
    return (
        <div className="flex w-full flex-col items-center px-4 pb-48">
            <div className="w-full max-w-md space-y-7">
                <div className="space-y-2 text-center">
                    <h2 className="text-3xl font-bold tracking-tight">Make L2 yours</h2>
                    <p className="text-sm text-muted-foreground">Choose how the app looks. You can change this anytime in settings.</p>
                </div>
                <AppearancePicker {...props} />
            </div>
        </div>
    );
}
