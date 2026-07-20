"use client";

import React, { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/domains/identity/ui/auth-context";
import type { Learner, LearningProfile } from "@/domains/learning-profile/model";
import {
    learnerFromDoc,
    learningProfileFromDoc,
} from "@/domains/learning-profile/client/projections";
import { useRouter, usePathname } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { FEATURES } from "@/constants/features";

interface OnboardingContextType {
    learner: Learner | null;
    learningProfile: LearningProfile | null;
    loading: boolean;
    isCompleted: boolean;
}

const OnboardingContext = createContext<OnboardingContextType>({
    learner: null,
    learningProfile: null,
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
    const isLandingRoute = pathname === '/';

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
    const learner = useMemo(
        () => account ? learnerFromDoc(account) : null,
        [account],
    );
    const activeLearningProfile = useMemo(
        () => learningProfile ? learningProfileFromDoc(learningProfile) : null,
        [learningProfile],
    );
    const publicRoute =
        pathname.startsWith('/onboarding') ||
        pathname.startsWith('/login') ||
        pathname.startsWith('/sign-in') ||
        pathname.startsWith('/sign-up') ||
        pathname.startsWith('/verify-email') ||
        isLandingRoute;
    const shouldRedirectToOnboarding = !loading && !!user && activeLearningProfile?.setupStatus !== 'completed' && !publicRoute;

    useEffect(() => {
        if (loading || !user) return;

        if (shouldRedirectToOnboarding) {
            router.push('/onboarding');
        }
    }, [loading, user, router, shouldRedirectToOnboarding]);

    const isCompleted = activeLearningProfile?.setupStatus === 'completed';

    return (
        <OnboardingContext.Provider value={{ learner, learningProfile: activeLearningProfile, loading, isCompleted }}>
            {shouldRedirectToOnboarding ? null : children}
        </OnboardingContext.Provider>
    );
};
