"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type LanguageCode = "it" | "de" | "es";

interface LanguageState {
    language: LanguageCode;
    setLanguage: (lang: LanguageCode) => void;
    getCollectionName: () => string;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

export const LANGUAGES: Record<LanguageCode, { label: string, flag: string, gradient: string, primaryColor: string, voiceColor: string }> = {
    it: {
        label: "Italian",
        flag: "🇮🇹",
        gradient: "from-red-50/80 via-white to-white dark:from-red-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-red-500 text-white hover:bg-red-600",
        voiceColor: "text-red-500"
    },
    de: {
        label: "German",
        flag: "🇩🇪",
        gradient: "from-amber-50/80 via-white to-white dark:from-amber-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-amber-500 text-white hover:bg-amber-600",
        voiceColor: "text-amber-500"
    },
    es: {
        label: "Spanish",
        flag: "🇪🇸",
        gradient: "from-orange-50/80 via-white to-white dark:from-orange-950/20 dark:via-background dark:to-background",
        primaryColor: "bg-orange-500 text-white hover:bg-orange-600",
        voiceColor: "text-orange-500"
    },
};

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<LanguageCode>("it");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        const saved = localStorage.getItem("l2-language") as LanguageCode;
        if (saved && LANGUAGES[saved]) {
            setLanguageState(saved);
        }
        setMounted(true);
    }, []);

    const setLanguage = (lang: LanguageCode) => {
        setLanguageState(lang);
        localStorage.setItem("l2-language", lang);
    };

    const getCollectionName = () => {
        return `terms_${language}`;
    };

    if (!mounted) return null; // Prevent hydration mismatch or flash of default lang

    return (
        <LanguageContext.Provider value={{ language, setLanguage, getCollectionName }}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error("useLanguage must be used within a LanguageProvider");
    }
    return context;
}
