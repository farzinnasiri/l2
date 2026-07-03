"use client";

import { createContext, useContext, useSyncExternalStore, ReactNode } from "react";
import { LANGUAGES, LanguageCode } from "@/constants/languages";

export { LANGUAGES };
export type { LanguageCode };

interface LanguageState {
    language: LanguageCode;
    setLanguage: (lang: LanguageCode) => void;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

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

    return (
        <LanguageContext.Provider value={{ language, setLanguage }}>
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
