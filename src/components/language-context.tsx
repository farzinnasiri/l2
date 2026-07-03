"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from "react";
import { LANGUAGES, LanguageCode } from "@/constants/languages";
import { useAuth } from "@/components/auth-context";
import { useOnboarding } from "@/components/onboarding-provider";

export { LANGUAGES };
export type { LanguageCode };

interface LanguageState {
    language: LanguageCode;
    setLanguage: (lang: LanguageCode) => void;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

const LANGUAGE_STORAGE_EVENT = "l2-language-change";
const LANGUAGE_STORAGE_KEY = "l2-language";
const LANGUAGE_OWNER_KEY = "l2-language-owner";

function getStoredLanguage(): LanguageCode {
    if (typeof window === "undefined") return "it";

    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as LanguageCode;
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
    const { user } = useAuth();
    const { profile } = useOnboarding();
    const language = useSyncExternalStore(
        subscribeToLanguageChanges,
        getStoredLanguage,
        (): LanguageCode => "it"
    );

    useEffect(() => {
        if (!user || !profile?.targetLanguage || !LANGUAGES[profile.targetLanguage as LanguageCode]) return;

        const profileLanguage = profile.targetLanguage as LanguageCode;
        const languageOwner = localStorage.getItem(LANGUAGE_OWNER_KEY);

        if (languageOwner === user.uid) return;

        localStorage.setItem(LANGUAGE_STORAGE_KEY, profileLanguage);
        localStorage.setItem(LANGUAGE_OWNER_KEY, user.uid);
        window.dispatchEvent(new Event(LANGUAGE_STORAGE_EVENT));
    }, [user, profile?.targetLanguage]);

    const setLanguage = (lang: LanguageCode) => {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
        if (user) {
            localStorage.setItem(LANGUAGE_OWNER_KEY, user.uid);
        }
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
