"use client";

import React, { createContext, useContext, useEffect, useRef } from "react";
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
    const convexProfile = useQuery(api.users.getCurrentProfile, user ? {} : "skip");
    const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
    const ensureAttemptedFor = useRef<string | null>(null);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (authLoading) return;

        if (!user) {
            return;
        }

        if (FEATURES.EMAIL_VERIFICATION_REQUIRED && !user.emailVerified) {
            if (!pathname.startsWith('/verify-email') && !pathname.startsWith('/login')) {
                router.push('/verify-email');
            }
            return;
        }

        if (convexProfile !== undefined && ensureAttemptedFor.current !== user.uid) {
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
    }, [user, authLoading, pathname, router, convexProfile, ensureCurrentUser]);

    const loading = authLoading || (!!user && convexProfile === undefined);
    const profile = (convexProfile ?? null) as UserProfile | null;

    useEffect(() => {
        if (loading || !user) return;
        const publicRoute =
            pathname.startsWith('/onboarding') ||
            pathname.startsWith('/login') ||
            pathname.startsWith('/sign-in') ||
            pathname.startsWith('/sign-up') ||
            pathname.startsWith('/verify-email');

        if (profile?.onboardingStatus !== 'completed' && !publicRoute) {
            router.push('/onboarding');
        }
    }, [loading, user, profile, pathname, router]);

    const isCompleted = profile?.onboardingStatus === 'completed';

    return (
        <OnboardingContext.Provider value={{ profile, loading, isCompleted }}>
            {children}
        </OnboardingContext.Provider>
    );
};
