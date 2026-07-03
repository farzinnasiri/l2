"use client";

import { createContext, useContext, useSyncExternalStore, ReactNode } from "react";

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

const LANGUAGE_STORAGE_EVENT = "l2-language-change";

function getStoredLanguage(): LanguageCode {
    if (typeof window === "undefined") return "it";

    const saved = localStorage.getItem("l2-language") as LanguageCode;
    return saved && LANGUAGES[saved] ? saved : "it";
}

function subscribeToLanguageChanges(callback: () => void) {
    window.addEventListener("storage", callback);
    window.addEventListener(LANGUAGE_STORAGE_EVENT, callback);

    return () => {
        window.removeEventListener("storage", callback);
        window.removeEventListener(LANGUAGE_STORAGE_EVENT, callback);
    };
}

export function LanguageProvider({ children }: { children: ReactNode }) {
    const language = useSyncExternalStore(
        subscribeToLanguageChanges,
        getStoredLanguage,
        (): LanguageCode => "it"
    );

    const setLanguage = (lang: LanguageCode) => {
        localStorage.setItem("l2-language", lang);
        window.dispatchEvent(new Event(LANGUAGE_STORAGE_EVENT));
    };

    const getCollectionName = () => {
        return `terms_${language}`;
    };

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
