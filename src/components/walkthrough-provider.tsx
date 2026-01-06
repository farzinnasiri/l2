"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "./auth-context";
import { useOnboarding } from "./onboarding-provider";
import { IntroductionWalkthrough } from "./introduction-walkthrough";

interface WalkthroughContextType {
    showWalkthrough: boolean;
    markComplete: (status: 'completed' | 'skipped') => Promise<void>;
}

const WalkthroughContext = createContext<WalkthroughContextType>({
    showWalkthrough: false,
    markComplete: async () => { },
});

export const useWalkthrough = () => useContext(WalkthroughContext);

export const WalkthroughProvider = ({ children }: { children: React.ReactNode }) => {
    const { user } = useAuth();
    const { profile, isCompleted: onboardingCompleted } = useOnboarding();
    const [showWalkthrough, setShowWalkthrough] = useState(false);

    useEffect(() => {
        if (!user || !onboardingCompleted || !profile) {
            setShowWalkthrough(false);
            return;
        }

        // Show walkthrough if user has completed onboarding but hasn't seen the intro
        const hasSeenWalkthrough = profile.introWalkthroughStatus === 'completed' ||
            profile.introWalkthroughStatus === 'skipped';

        setShowWalkthrough(!hasSeenWalkthrough);
    }, [user, onboardingCompleted, profile]);

    const markComplete = async (status: 'completed' | 'skipped') => {
        if (!user?.uid) return;

        try {
            await updateDoc(doc(db, "users", user.uid), {
                introWalkthroughStatus: status
            });
            setShowWalkthrough(false);
        } catch (error) {
            console.error("Failed to update walkthrough status:", error);
        }
    };

    const handleComplete = () => {
        markComplete('completed');
    };

    const handleSkip = () => {
        markComplete('skipped');
    };

    return (
        <WalkthroughContext.Provider value={{ showWalkthrough, markComplete }}>
            {children}
            {showWalkthrough && (
                <IntroductionWalkthrough onComplete={handleComplete} onSkip={handleSkip} />
            )}
        </WalkthroughContext.Provider>
    );
};
