"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import {
    SensoryUIProvider,
    useSensoryUI,
} from "@/platform/sensory/sensory-ui/config/provider";
import type { SensoryUIConfig } from "@/platform/sensory/sensory-ui/config/config";
import type { SoundRole } from "@/platform/sensory/sensory-ui/config/sound-roles";
import { SoundEffectsContextProvider } from "@/platform/sensory/sound-effects";

const SOUND_STORAGE_KEY = "l2-sound-effects-enabled";

const L2_SOUND_CONFIG: Partial<SensoryUIConfig> = {
    theme: "l2",
    volume: 0.38,
    categories: {
        // Taps, toggles, navigation and surfaces opening or closing are too
        // frequent to deserve sound; their motion and state already explain
        // them. Outcomes and milestones keep their cues.
        interaction: false,
        overlay: false,
        navigation: false,
        notification: true,
        hero: true,
    },
    // Reduced motion is a visual need; the learner's sound setting alone
    // decides whether interface sound plays.
    reducedMotion: "force-on",
};

function getStoredPreference() {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
    return stored === null ? true : stored === "true";
}

function SoundEffectsBridge({
    children,
    enabled,
    setEnabled,
}: {
    children: React.ReactNode;
    enabled: boolean;
    setEnabled: (enabled: boolean) => void;
}) {
    const { playSound: playSensorySound, setMuted } = useSensoryUI();

    useEffect(() => {
        setMuted(!enabled);
    }, [enabled, setMuted]);

    const playSound = useCallback((role: SoundRole) => {
        if (!enabled) return;
        void playSensorySound(role);
    }, [enabled, playSensorySound]);

    return (
        <SoundEffectsContextProvider value={{ enabled, setEnabled, playSound }}>
            {children}
        </SoundEffectsContextProvider>
    );
}

export function SoundEffectsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const storedSettings = useQuery(api.domains.identity.settings_interface.get, user ? {} : "skip");
    const [enabled, setEnabledState] = useState(getStoredPreference);

    useEffect(() => {
        if (typeof storedSettings?.soundEffectsEnabled !== "boolean") return;
        setEnabledState(storedSettings.soundEffectsEnabled);
        window.localStorage.setItem(SOUND_STORAGE_KEY, String(storedSettings.soundEffectsEnabled));
    }, [storedSettings?.soundEffectsEnabled]);

    const setEnabled = useCallback((nextEnabled: boolean) => {
        setEnabledState(nextEnabled);
        if (typeof window !== "undefined") {
            window.localStorage.setItem(SOUND_STORAGE_KEY, String(nextEnabled));
        }
    }, []);

    return (
        <SensoryUIProvider config={L2_SOUND_CONFIG}>
            <SoundEffectsBridge enabled={enabled} setEnabled={setEnabled}>
                {children}
            </SoundEffectsBridge>
        </SensoryUIProvider>
    );
}
