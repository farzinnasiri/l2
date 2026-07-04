"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useAuth } from "@/components/auth-context";

export type SoundEffect =
    | "ui.tap"
    | "practice.tile"
    | "practice.correct"
    | "practice.incorrect"
    | "practice.reveal"
    | "term.saved"
    | "session.complete";

type SoundEffectsContextValue = {
    enabled: boolean;
    setEnabled: (enabled: boolean) => void;
    playSound: (effect: SoundEffect) => void;
};

const SOUND_STORAGE_KEY = "l2-sound-effects-enabled";
const SOUND_VOLUME = 0.42;

const SOUND_FILES: Record<SoundEffect, string> = {
    "ui.tap": "/sounds/ui-tap.wav",
    "practice.tile": "/sounds/tile.wav",
    "practice.correct": "/sounds/correct.wav",
    "practice.incorrect": "/sounds/incorrect.wav",
    "practice.reveal": "/sounds/reveal.wav",
    "term.saved": "/sounds/save.wav",
    "session.complete": "/sounds/complete.wav",
};

const SoundEffectsContext = createContext<SoundEffectsContextValue | undefined>(undefined);

function getStoredPreference() {
    if (typeof window === "undefined") return true;
    const stored = window.localStorage.getItem(SOUND_STORAGE_KEY);
    return stored === null ? true : stored === "true";
}

export function SoundEffectsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const storedSettings = useQuery(api.settings.get, user ? {} : "skip");
    const [enabled, setEnabledState] = useState(getStoredPreference);
    const audioContextRef = useRef<AudioContext | null>(null);
    const bufferCache = useRef(new Map<SoundEffect, AudioBuffer>());
    const lastPlayedAt = useRef(new Map<SoundEffect, number>());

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

    const getAudioContext = useCallback(() => {
        if (typeof window === "undefined") return null;

        if (!audioContextRef.current) {
            audioContextRef.current = new AudioContext();
        }

        return audioContextRef.current;
    }, []);

    const loadBuffer = useCallback(async (effect: SoundEffect, ctx: AudioContext) => {
        const cached = bufferCache.current.get(effect);
        if (cached) return cached;

        const response = await fetch(SOUND_FILES[effect]);
        const arrayBuffer = await response.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        bufferCache.current.set(effect, decoded);
        return decoded;
    }, []);

    const playSound = useCallback((effect: SoundEffect) => {
        if (!enabled) return;

        const now = Date.now();
        const last = lastPlayedAt.current.get(effect) ?? 0;
        if (now - last < 70) return;
        lastPlayedAt.current.set(effect, now);

        const ctx = getAudioContext();
        if (!ctx) return;

        void (async () => {
            try {
                if (ctx.state === "suspended") {
                    await ctx.resume();
                }

                const buffer = await loadBuffer(effect, ctx);
                const source = ctx.createBufferSource();
                const gain = ctx.createGain();
                gain.gain.value = SOUND_VOLUME;
                source.buffer = buffer;
                source.connect(gain);
                gain.connect(ctx.destination);
                source.start();
            } catch {
                // Sound effects are non-critical; failing silently avoids UI interruptions.
            }
        })();
    }, [enabled, getAudioContext, loadBuffer]);

    return (
        <SoundEffectsContext.Provider value={{ enabled, setEnabled, playSound }}>
            {children}
        </SoundEffectsContext.Provider>
    );
}

export function useSoundEffects() {
    const context = useContext(SoundEffectsContext);
    if (!context) {
        throw new Error("useSoundEffects must be used within SoundEffectsProvider");
    }
    return context;
}
