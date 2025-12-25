"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type LanguageCode = "it" | "de" | "es";

interface LanguageState {
    language: LanguageCode;
    setLanguage: (lang: LanguageCode) => void;
    getCollectionName: () => string;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

export const LANGUAGES: Record<LanguageCode, { label: string, flag: string }> = {
    it: { label: "Italian", flag: "🇮🇹" },
    de: { label: "German", flag: "🇩🇪" },
    es: { label: "Spanish", flag: "🇪🇸" },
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
