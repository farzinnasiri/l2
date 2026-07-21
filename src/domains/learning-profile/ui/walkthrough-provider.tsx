"use client";

import React, { createContext, useContext, useState } from "react";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useOnboarding } from "@/domains/learning-profile/ui/onboarding-provider";
import { IntroductionWalkthrough } from "./introduction-walkthrough";
import { useMutation } from "convex/react";
import { api } from "../../../../convex/_generated/api";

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
    const { learner, isCompleted: onboardingCompleted } = useOnboarding();
    const [dismissed, setDismissed] = useState(false);
    const markWalkthrough = useMutation(api.domains.identity.interface.markWalkthrough);

    const hasSeenWalkthrough = learner?.introWalkthroughStatus === 'completed' ||
        learner?.introWalkthroughStatus === 'skipped';
    const showWalkthrough = !!user && onboardingCompleted && !!learner && !hasSeenWalkthrough && !dismissed;

    const markComplete = async (status: 'completed' | 'skipped') => {
        if (!user?.uid) return;

        try {
            await markWalkthrough({ status });
            setDismissed(true);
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
