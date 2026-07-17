"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useAuth } from "./auth-context";
import { UserProfile } from "@/types/user";
import { useRouter, usePathname } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { FEATURES } from "@/constants/features";

interface OnboardingContextType {
    profile: UserProfile | null;
    loading: boolean;
    isCompleted: boolean;
}

const OnboardingContext = createContext<OnboardingContextType>({
    profile: null,
    loading: true,
    isCompleted: false,
});

export const useOnboarding = () => useContext(OnboardingContext);

export const OnboardingProvider = ({ children }: { children: React.ReactNode }) => {
    const { user, loading: authLoading } = useAuth();
    const account = useQuery(api.users.getCurrentProfile, user ? {} : "skip");
    const learningProfile = useQuery(api.learningProfiles.getActive, user ? {} : "skip");
    const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
    const ensureAttemptedFor = useRef<string | null>(null);
    const router = useRouter();
    const pathname = usePathname();
    const isLandingRoute = /^\/landing[123](?:\/|$)/.test(pathname);

    useEffect(() => {
        if (authLoading) return;

        if (!user) {
            return;
        }

        if (FEATURES.EMAIL_VERIFICATION_REQUIRED && !user.emailVerified) {
            if (!pathname.startsWith('/verify-email') && !pathname.startsWith('/login') && !isLandingRoute) {
                router.push('/verify-email');
            }
            return;
        }

        if (account !== undefined && ensureAttemptedFor.current !== user.uid) {
            ensureAttemptedFor.current = user.uid;
            ensureCurrentUser({
                email: user.email || undefined,
                imageUrl: user.imageUrl || undefined,
                displayName: user.displayName || undefined,
                timezoneOffsetMinutes: new Date().getTimezoneOffset(),
            }).catch((error) => {
                console.error("Failed to create Convex user profile:", error);
            });
        }
    }, [user, authLoading, pathname, router, account, ensureCurrentUser, isLandingRoute]);

    const loading = authLoading || (!!user && (account === undefined || learningProfile === undefined));
    const profile: UserProfile | null = useMemo(() => account && learningProfile
        ? {
            learningProfileId: learningProfile._id,
            displayName: account.displayName ?? "Learner",
            birthYear: account.birthYear ?? 2000,
            targetLanguage: learningProfile.language,
            proficiency: learningProfile.proficiency ?? 0,
            domains: learningProfile.domains ?? [],
            interests: learningProfile.interests ?? [],
            persona: learningProfile.persona ?? 0,
            learningGoals: learningProfile.learningGoals ?? [],
            trainingRhythm: learningProfile.trainingRhythm ?? "flow",
            exposureChannels: learningProfile.exposureChannels ?? ["l2_only"],
            timezoneOffsetMinutes: account.timezoneOffsetMinutes,
            setupStatus: learningProfile.setupStatus,
            commitmentCompleted: learningProfile.commitmentCompleted ?? false,
            introWalkthroughStatus: account.introWalkthroughStatus,
            createdAt: learningProfile.createdAt,
            updatedAt: learningProfile.updatedAt,
        }
        : null, [account, learningProfile]);
    const publicRoute =
        pathname.startsWith('/onboarding') ||
        pathname.startsWith('/login') ||
        pathname.startsWith('/sign-in') ||
        pathname.startsWith('/sign-up') ||
        pathname.startsWith('/verify-email') ||
        isLandingRoute;
    const shouldRedirectToOnboarding = !loading && !!user && profile?.setupStatus !== 'completed' && !publicRoute;

    useEffect(() => {
        if (loading || !user) return;

        if (shouldRedirectToOnboarding) {
            router.push('/onboarding');
        }
    }, [loading, user, router, shouldRedirectToOnboarding]);

    const isCompleted = profile?.setupStatus === 'completed';

    return (
        <OnboardingContext.Provider value={{ profile, loading, isCompleted }}>
            {shouldRedirectToOnboarding ? null : children}
        </OnboardingContext.Provider>
    );
};
