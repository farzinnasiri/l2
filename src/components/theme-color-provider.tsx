"use client";

import { ReactNode, useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/components/auth-context";
import { applyThemeColor, DEFAULT_THEME_COLOR, isThemeColor } from "@/constants/theme-colors";

export function ThemeColorProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const storedSettings = useQuery(api.settings.get, user ? {} : "skip");

    useEffect(() => {
        const color = isThemeColor(storedSettings?.themeColor)
            ? storedSettings.themeColor
            : DEFAULT_THEME_COLOR;
        applyThemeColor(color);
    }, [storedSettings?.themeColor]);

    return <>{children}</>;
}
