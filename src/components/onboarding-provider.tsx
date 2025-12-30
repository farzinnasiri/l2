"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./auth-context";
import { UserProfile } from "@/types/user";
import { useRouter, usePathname } from "next/navigation";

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

        const userDocRef = doc(db, "users", user.uid);
        const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
            if (docSnap.exists()) {
                const data = docSnap.data() as UserProfile;
                setProfile(data);

                // Redirection logic
                if (data.onboardingStatus !== 'completed' && !pathname.startsWith('/onboarding') && !pathname.startsWith('/login')) {
                    router.push('/onboarding');
                }
            } else {
                // No profile yet, must onboard
                setProfile(null);
                if (!pathname.startsWith('/onboarding') && !pathname.startsWith('/login')) {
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
