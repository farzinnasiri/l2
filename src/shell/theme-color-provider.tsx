"use client";

import { ReactNode, useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { DEFAULT_THEME_COLOR, isThemeColor, saveThemeColor } from "@/platform/browser/theme-colors";

export function ThemeColorProvider({ children }: { children: ReactNode }) {
    const { user, loading } = useAuth();
    const storedSettings = useQuery(api.domains.identity.settings_interface.get, user ? {} : "skip");

    useEffect(() => {
        if (loading) return;
        if (user && storedSettings === undefined) return;

        const color = isThemeColor(storedSettings?.themeColor)
            ? storedSettings.themeColor
            : DEFAULT_THEME_COLOR;
        saveThemeColor(color);
    }, [loading, storedSettings, storedSettings?.themeColor, user]);

    return <>{children}</>;
}
