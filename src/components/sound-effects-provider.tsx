"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import {
    SensoryUIProvider,
    useSensoryUI,
} from "@/lib/sensory-ui/config/provider";
import type { SensoryUIConfig } from "@/lib/sensory-ui/config/config";
import type { SoundRole } from "@/lib/sensory-ui/config/sound-roles";

type SoundEffectsContextValue = {
    enabled: boolean;
    setEnabled: (enabled: boolean) => void;
    playSound: (role: SoundRole) => void;
};

const SOUND_STORAGE_KEY = "l2-sound-effects-enabled";

const L2_SOUND_CONFIG: Partial<SensoryUIConfig> = {
    theme: "l2",
    volume: 0.38,
    categories: {
        interaction: true,
        overlay: true,
        navigation: true,
        notification: true,
        hero: true,
    },
    reducedMotion: "inherit",
};

const SoundEffectsContext = createContext<SoundEffectsContextValue | undefined>(undefined);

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
        <SoundEffectsContext.Provider value={{ enabled, setEnabled, playSound }}>
            {children}
        </SoundEffectsContext.Provider>
    );
}

export function SoundEffectsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const storedSettings = useQuery(api.settings.get, user ? {} : "skip");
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

export function useSoundEffects() {
    const context = useContext(SoundEffectsContext);
    if (!context) {
        throw new Error("useSoundEffects must be used within SoundEffectsProvider");
    }
    return context;
}
