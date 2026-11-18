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
import { L2_SOUND_FILES } from "@/platform/sensory/sensory-ui/config/l2-pack";
import { decodeAudioData } from "@/platform/sensory/sensory-ui/config/engine";

const SOUND_STORAGE_KEY = "l2-sound-effects-enabled";

const L2_SOUND_CONFIG: Partial<SensoryUIConfig> = {
    theme: "l2",
    volume: 0.38,
    categories: {
        // Taps, toggles and navigation are too frequent to deserve sound; their
        // motion and state already explain them. Surfaces opening and closing,
        // outcomes and milestones use the soft SND01 sounds.
        interaction: false,
        overlay: true,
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

    // Decode the sound files after the first interaction so the first open
    // or close plays without a fetch delay.
    useEffect(() => {
        if (!enabled) return;
        const preload = () => {
            for (const file of L2_SOUND_FILES) void decodeAudioData(file).catch(() => undefined);
        };
        window.addEventListener("pointerdown", preload, { once: true });
        return () => window.removeEventListener("pointerdown", preload);
    }, [enabled]);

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
