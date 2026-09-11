"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { LearningProfile } from "@/domains/learning-profile/model";
import { DEFAULT_LANGUAGE_CODE, LANGUAGES, type LanguageCode } from "@/domains/learning-profile/languages";
import { useAuth } from "@/domains/identity/ui/auth-context";

export { LANGUAGES };
export type { LanguageCode };

interface LanguageState {
    language: LanguageCode;
    learningProfileId: Id<"learningProfiles"> | null;
    profile: LearningProfile | null;
    profiles: LearningProfile[];
    loading: boolean;
    setLanguage: (language: LanguageCode) => Promise<LearningProfile | null>;
    activateLearningProfile: (learningProfileId: Id<"learningProfiles">) => Promise<LearningProfile | null>;
}

const LanguageContext = createContext<LanguageState | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const profiles = useQuery(api.domains.learning_profile.interface.list, user ? {} : "skip");
    const activeProfile = useQuery(api.domains.learning_profile.interface.getActive, user ? {} : "skip");
    const createProfile = useMutation(api.domains.learning_profile.interface.create);
    const setActiveProfile = useMutation(api.domains.learning_profile.interface.setActive);

    const setLanguage = async (language: LanguageCode) => {
        const existing = profiles?.find((profile) => profile.learningLanguage === language);
        if (existing) {
            await setActiveProfile({ learningProfileId: existing.learningProfileId });
            return existing;
        }
        return await createProfile({ learningLanguage: language });
    };

    const activateLearningProfile = useCallback(async (learningProfileId: Id<"learningProfiles">) => {
        const existing = profiles?.find((profile) => profile.learningProfileId === learningProfileId);
        if (!existing) return null;
        await setActiveProfile({ learningProfileId });
        return existing;
    }, [profiles, setActiveProfile]);

    return (
        <LanguageContext.Provider
            value={{
                language: activeProfile?.learningLanguage ?? DEFAULT_LANGUAGE_CODE,
                learningProfileId: activeProfile?.learningProfileId ?? null,
                profile: activeProfile ?? null,
                profiles: profiles ?? [],
                loading: !!user && (profiles === undefined || activeProfile === undefined),
                setLanguage,
                activateLearningProfile,
            }}
        >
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
