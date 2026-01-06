"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./auth-context";
import { UserProfile } from "@/types/user";
import { useRouter, usePathname } from "next/navigation";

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
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (authLoading) return;

        if (!user) {
            setProfile(null);
            setLoading(false);
            return;
        }

        // If email verification is required and user hasn't verified, don't check onboarding
        // Let the verify-email page handle them
        if (FEATURES.EMAIL_VERIFICATION_REQUIRED && !user.emailVerified) {
            setLoading(false);
            if (!pathname.startsWith('/verify-email') && !pathname.startsWith('/login')) {
                router.push('/verify-email');
            }
            return;
        }

        const userDocRef = doc(db, "users", user.uid);
        const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data() as UserProfile;
                setProfile(data);

                // Redirection logic - also exclude verify-email route
                if (data.onboardingStatus !== 'completed' && !pathname.startsWith('/onboarding') && !pathname.startsWith('/login') && !pathname.startsWith('/verify-email')) {
                    router.push('/onboarding');
                }
            } else {
                // No profile yet, must onboard
                setProfile(null);
                if (!pathname.startsWith('/onboarding') && !pathname.startsWith('/login') && !pathname.startsWith('/verify-email')) {
                    router.push('/onboarding');
                }
            }
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user, authLoading, pathname, router]);

    const isCompleted = profile?.onboardingStatus === 'completed';

    return (
        <OnboardingContext.Provider value={{ profile, loading, isCompleted }}>
            {children}
        </OnboardingContext.Provider>
    );
};
