"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Speed } from "@/types";
import { DEFAULT_VOICE, VOICES } from "@/lib/tts-config";
import { generateSpeech } from "@/app/tts-actions";
import { decodeBase64ToBytes, decodeAudioData, GEMINI_SAMPLE_RATE } from "@/lib/audio-utils";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { toast } from "sonner";
import { ttsCache } from "@/lib/tts-cache";

interface TTSContextType {
    voice: string;
    speed: Speed;
    setVoice: (voice: string) => void;
    setSpeed: (speed: Speed) => void;
    play: (text: string) => Promise<void>;
    stop: () => void;
    clearCache: () => Promise<void>;
    getCacheStats: () => Promise<{ count: number; estimatedSize: number }>;
    isPlaying: boolean;
    isLoading: boolean;
    currentText: string | null;
}

const TTSContext = createContext<TTSContextType | undefined>(undefined);

function getCacheKey(text: string, voice: string, speed: Speed, language: string): string {
    return `${text}|${voice}|${speed}|${language}`;
}

export function TTSProvider({ children }: { children: React.ReactNode }) {
    const { language } = useLanguage();
    const pathname = usePathname();
    const [voice, setVoice] = useState<string>(DEFAULT_VOICE);
    const [speed, setSpeed] = useState<Speed>(Speed.Normal);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [currentText, setCurrentText] = useState<string | null>(null);

    // Audio Context Ref - created lazily
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);

    // Request ID to track the latest play request and ignore stale results
    const requestIdRef = useRef<number>(0);

    // Load settings from localStorage
    useEffect(() => {
        const savedVoice = localStorage.getItem("tts-voice");
        const savedSpeed = localStorage.getItem("tts-speed") as Speed;

        // Validate saved voice against available voices (migration from old IDs)
        if (savedVoice) {
            const isValidVoice = VOICES.some(v => v.id === savedVoice);
            setVoice(isValidVoice ? savedVoice : DEFAULT_VOICE);
        }

        if (savedSpeed) setSpeed(savedSpeed);
    }, []);

    // Save settings
    useEffect(() => {
        localStorage.setItem("tts-voice", voice);
        localStorage.getItem("tts-speed") !== speed && localStorage.setItem("tts-speed", speed);
    }, [voice, speed]);

    // Get or create AudioContext
    const getAudioContext = useCallback(() => {
        if (typeof window === 'undefined') return null;

        // Create new context if needed or if current one is closed
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            audioContextRef.current = new AudioContextClass({ sampleRate: GEMINI_SAMPLE_RATE });
        }

        return audioContextRef.current;
    }, []);

    const stop = useCallback(() => {
        if (sourceNodeRef.current) {
            try {
                sourceNodeRef.current.stop();
                sourceNodeRef.current.disconnect();
            } catch (e) {
                // Ignore errors if already stopped
            }
            sourceNodeRef.current = null;
        }
        setIsPlaying(false);
        setIsLoading(false);
        setCurrentText(null);
    }, []);

    // Stop audio on route change
    useEffect(() => {
        stop();
    }, [pathname, stop]);

    // Stop audio when tab becomes hidden
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden) {
                stop();
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [stop]);

    const play = useCallback(async (text: string) => {
        if (!text.trim()) return;

        const ctx = getAudioContext();
        if (!ctx) {
            toast.error("Audio not supported");
            return;
        }

        // Resume context if suspended (browser policy)
        if (ctx.state === 'suspended') {
            await ctx.resume();
        }

        // Increment request ID for this new play request
        const thisRequestId = ++requestIdRef.current;

        stop(); // Stop any currently playing audio

        setIsLoading(true);
        setCurrentText(text);

        try {
            const languageName = LANGUAGES[language].label;
            const cacheKey = getCacheKey(text, voice, speed, languageName);

            // Try to get from IndexedDB cache
            let base64Audio = await ttsCache.get(cacheKey);

            if (!base64Audio) {
                // Cache miss - fetch from API
                base64Audio = await generateSpeech(text, speed, voice, languageName);

                // Store in cache (IndexedDB handles eviction automatically)
                await ttsCache.set(cacheKey, base64Audio);
            }

            // Check if this request is still the active one
            if (thisRequestId !== requestIdRef.current) {
                // A newer play request has been made, ignore this result
                return;
            }

            // Decode base64 to bytes, then use native Web Audio API to decode MP3
            const audioBytes = decodeBase64ToBytes(base64Audio);
            const arrayBuffer = audioBytes.buffer.slice(audioBytes.byteOffset, audioBytes.byteOffset + audioBytes.byteLength) as ArrayBuffer;
            const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

            // Double-check after async decoding
            if (thisRequestId !== requestIdRef.current) {
                return;
            }

            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);

            // Store reference BEFORE setting up callback
            sourceNodeRef.current = source;

            source.onended = () => {
                // Only reset state if THIS source is still the active one
                if (sourceNodeRef.current === source) {
                    setIsPlaying(false);
                    setCurrentText(null);
                    sourceNodeRef.current = null;
                }
            };

            source.start();
            setIsLoading(false);
            setIsPlaying(true);

        } catch (error) {
            // Only handle error if this is still the active request
            if (thisRequestId === requestIdRef.current) {
                console.error("TTS Error:", error);
                setIsLoading(false);
                setIsPlaying(false);
                setCurrentText(null);
                toast.error("Failed to generate speech");
            }
        }
    }, [speed, voice, language, getAudioContext, stop]);

    const clearCache = useCallback(async () => {
        await ttsCache.clear();
    }, []);

    const getCacheStats = useCallback(async () => {
        return await ttsCache.getStats();
    }, []);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            stop();
            if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
                audioContextRef.current.close();
            }
        };
    }, [stop]);

    return (
        <TTSContext.Provider value={{ voice, speed, setVoice, setSpeed, play, stop, clearCache, getCacheStats, isPlaying, isLoading, currentText }}>
            {children}
        </TTSContext.Provider>
    );
}

export function useTTS() {
    const context = useContext(TTSContext);
    if (context === undefined) {
        throw new Error("useTTS must be used within a TTSProvider");
    }
    return context;
}
