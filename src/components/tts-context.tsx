"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Speed } from "@/types";
import { DEFAULT_VOICE, VOICES } from "@/lib/tts-config";
import { decodeAudioData, decodeBase64ToBytes, OPENAI_AUDIO_SAMPLE_RATE } from "@/lib/audio-utils";
import { useLanguage, LANGUAGES } from "@/components/language-context";
import { toast } from "sonner";
import { ttsCache } from "@/lib/tts-cache";
import { useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { createWideEvent } from "@/lib/wide-events";

export interface TTSSegment {
    id: string;
    text: string;
    language?: string;
}

type PlayOptions = {
    speedOverride?: Speed;
    languageOverride?: string;
};

type SequenceOptions = PlayOptions & {
    startIndex?: number;
    onComplete?: () => void;
};

interface TTSContextType {
    voice: string;
    speed: Speed;
    setVoice: (voice: string) => void;
    setSpeed: (speed: Speed) => void;
    play: (text: string, options?: PlayOptions) => Promise<void>;
    playSequence: (segments: TTSSegment[], options?: SequenceOptions) => Promise<void>;
    stop: () => void;
    clearCache: () => Promise<void>;
    getCacheStats: () => Promise<{ count: number; estimatedSize: number }>;
    isPlaying: boolean;
    isLoading: boolean;
    currentText: string | null;
    currentSpeed: Speed | null;
    activeSegmentId: string | null;
    sequenceIndex: number | null;
    sequenceTotal: number | null;
}

const TTSContext = createContext<TTSContextType | undefined>(undefined);

function getCacheKey(text: string, voice: string, speed: Speed, language: string): string {
    return `${text}|${voice}|${speed}|${language}`;
}

type AudioContextWindow = Window & typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
};

function getSavedVoice(): string {
    if (typeof window === "undefined") return DEFAULT_VOICE;

    const savedVoice = localStorage.getItem("tts-voice");
    if (!savedVoice) return DEFAULT_VOICE;

    return VOICES.some(v => v.id === savedVoice) ? savedVoice : DEFAULT_VOICE;
}

function getSavedSpeed(): Speed {
    if (typeof window === "undefined") return Speed.Normal;

    const savedSpeed = localStorage.getItem("tts-speed") as Speed | null;
    return savedSpeed && Object.values(Speed).includes(savedSpeed) ? savedSpeed : Speed.Normal;
}

export function TTSProvider({ children }: { children: React.ReactNode }) {
    const { language } = useLanguage();
    const pathname = usePathname();
    const generateSpeech = useAction(api.ai.generateSpeech);
    const [voice, setVoice] = useState<string>(getSavedVoice);
    const [speed, setSpeed] = useState<Speed>(getSavedSpeed);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [currentText, setCurrentText] = useState<string | null>(null);
    const [currentSpeed, setCurrentSpeed] = useState<Speed | null>(null);
    const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
    const [sequenceIndex, setSequenceIndex] = useState<number | null>(null);
    const [sequenceTotal, setSequenceTotal] = useState<number | null>(null);

    // Audio Context Ref - created lazily
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
    const playbackResolveRef = useRef<(() => void) | null>(null);

    // Request ID to track the latest play request and ignore stale results
    const requestIdRef = useRef<number>(0);
    const sequenceIdRef = useRef<number>(0);

    // Save settings
    useEffect(() => {
        localStorage.setItem("tts-voice", voice);
        if (localStorage.getItem("tts-speed") !== speed) {
            localStorage.setItem("tts-speed", speed);
        }
    }, [voice, speed]);

    // Get or create AudioContext
    const getAudioContext = useCallback(() => {
        if (typeof window === 'undefined') return null;

        // Create new context if needed or if current one is closed
        if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
            const AudioContextClass = window.AudioContext || (window as AudioContextWindow).webkitAudioContext;
            if (!AudioContextClass) return null;

            audioContextRef.current = new AudioContextClass({ sampleRate: OPENAI_AUDIO_SAMPLE_RATE });
        }

        return audioContextRef.current;
    }, []);

    const stopActiveSource = useCallback(() => {
        if (sourceNodeRef.current) {
            try {
                sourceNodeRef.current.stop();
                sourceNodeRef.current.disconnect();
            } catch {
                // Ignore errors if already stopped
            }
            sourceNodeRef.current = null;
        }

        playbackResolveRef.current?.();
        playbackResolveRef.current = null;
    }, []);

    const resetPlaybackState = useCallback(() => {
        setIsPlaying(false);
        setIsLoading(false);
        setCurrentText(null);
        setCurrentSpeed(null);
        setActiveSegmentId(null);
        setSequenceIndex(null);
        setSequenceTotal(null);
    }, []);

    const stop = useCallback(() => {
        requestIdRef.current++;
        sequenceIdRef.current++;
        stopActiveSource();
        resetPlaybackState();
    }, [resetPlaybackState, stopActiveSource]);

    const loadAudio = useCallback(async (text: string, playbackSpeed: Speed, languageOverride?: string) => {
        const languageName = languageOverride ?? LANGUAGES[language].label;
        const cacheKey = getCacheKey(text, voice, playbackSpeed, languageName);

        let base64Audio = await ttsCache.get(cacheKey);

        if (!base64Audio) {
            base64Audio = await generateSpeech({ text, speed: playbackSpeed, voiceId: voice });
            if (!base64Audio) {
                throw new Error("TTS action returned no audio");
            }
            await ttsCache.set(cacheKey, base64Audio);
        }

        return base64Audio;
    }, [generateSpeech, language, voice]);

    const prefetchAudio = useCallback(async (text: string, playbackSpeed: Speed, languageOverride?: string) => {
        try {
            await loadAudio(text, playbackSpeed, languageOverride);
        } catch (error) {
            console.warn("TTS prefetch failed:", error);
        }
    }, [loadAudio]);

    const startSource = useCallback((
        audioBuffer: AudioBuffer,
        text: string,
        playbackSpeed: Speed,
        requestId: number,
        segmentId: string | null,
    ) => {
        const ctx = getAudioContext();
        if (!ctx) return Promise.resolve();

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);

        sourceNodeRef.current = source;

        return new Promise<void>((resolve) => {
            playbackResolveRef.current = resolve;

            source.onended = () => {
                if (sourceNodeRef.current === source) {
                    setIsPlaying(false);
                    if (segmentId === null) {
                        setCurrentText(null);
                        setCurrentSpeed(null);
                        setActiveSegmentId(null);
                    }
                    sourceNodeRef.current = null;
                }
                if (playbackResolveRef.current === resolve) {
                    playbackResolveRef.current = null;
                }
                resolve();
            };

            setIsLoading(false);
            setIsPlaying(true);
            setCurrentText(text);
            setCurrentSpeed(playbackSpeed);
            setActiveSegmentId(segmentId);

            if (requestId === requestIdRef.current) {
                source.start();
            } else {
                source.disconnect();
                if (sourceNodeRef.current === source) {
                    sourceNodeRef.current = null;
                }
                if (playbackResolveRef.current === resolve) {
                    playbackResolveRef.current = null;
                }
                resolve();
            }
        });
    }, [getAudioContext]);

    // Stop audio when leaving the current route.
    useEffect(() => {
        return () => stop();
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

    const play = useCallback(async (text: string, options?: PlayOptions) => {
        if (!text.trim()) return;
        const playbackSpeed = options?.speedOverride ?? speed;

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
        sequenceIdRef.current++;

        stopActiveSource(); // Stop any currently playing audio

        setIsLoading(true);
        setCurrentText(text);
        setCurrentSpeed(playbackSpeed);
        setActiveSegmentId(null);
        setSequenceIndex(null);
        setSequenceTotal(null);
        const event = createWideEvent("tts_playback")
            .set("tts.sequence", false)
            .set("tts.speed", playbackSpeed)
            .set("tts.voice", voice)
            .set("tts.character_count", text.length)
            .startTiming("total");

        try {
            const base64Audio = await loadAudio(text, playbackSpeed, options?.languageOverride);

            // Check if this request is still the active one
            if (thisRequestId !== requestIdRef.current) {
                // A newer play request has been made, ignore this result
                return;
            }

            // Decode raw PCM directly instead of waiting on compressed audio decoding.
            const audioBytes = decodeBase64ToBytes(base64Audio);
            const audioBuffer = await decodeAudioData(audioBytes, ctx, OPENAI_AUDIO_SAMPLE_RATE);

            // Double-check after async decoding
            if (thisRequestId !== requestIdRef.current) {
                return;
            }

            await startSource(audioBuffer, text, playbackSpeed, thisRequestId, null);
            event.endTiming("total").success().emit();

        } catch (error) {
            // Only handle error if this is still the active request
            if (thisRequestId === requestIdRef.current) {
                console.error("TTS Error:", error);
                resetPlaybackState();
                toast.error("Failed to generate speech");
            }
            event.endTiming("total").failure(error instanceof Error ? error : "TTS playback failed").emit();
        }
    }, [speed, voice, getAudioContext, loadAudio, resetPlaybackState, startSource, stopActiveSource]);

    const playSequence = useCallback(async (segments: TTSSegment[], options?: SequenceOptions) => {
        const playableSegments = segments.filter(segment => segment.text.trim().length > 0);
        if (playableSegments.length === 0) return;

        const playbackSpeed = options?.speedOverride ?? speed;
        const startIndex = Math.min(
            Math.max(options?.startIndex ?? 0, 0),
            playableSegments.length - 1,
        );

        const ctx = getAudioContext();
        if (!ctx) {
            toast.error("Audio not supported");
            return;
        }

        if (ctx.state === 'suspended') {
            await ctx.resume();
        }

        const thisRequestId = ++requestIdRef.current;
        const thisSequenceId = ++sequenceIdRef.current;

        stopActiveSource();

        setSequenceTotal(playableSegments.length);
        setSequenceIndex(startIndex);
        const event = createWideEvent("tts_playback")
            .set("tts.sequence", true)
            .set("tts.speed", playbackSpeed)
            .set("tts.voice", voice)
            .set("tts.segment_count", playableSegments.length - startIndex)
            .startTiming("total");

        try {
            for (let index = startIndex; index < playableSegments.length; index++) {
                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return;

                const segment = playableSegments[index];
                setIsLoading(true);
                setIsPlaying(false);
                setCurrentText(segment.text);
                setCurrentSpeed(playbackSpeed);
                setActiveSegmentId(segment.id);
                setSequenceIndex(index);

                const base64Audio = await loadAudio(segment.text, playbackSpeed, segment.language);

                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return;

                const audioBytes = decodeBase64ToBytes(base64Audio);
                const audioBuffer = await decodeAudioData(audioBytes, ctx, OPENAI_AUDIO_SAMPLE_RATE);

                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return;

                const nextSegment = playableSegments[index + 1];
                if (nextSegment) {
                    void prefetchAudio(nextSegment.text, playbackSpeed, nextSegment.language);
                }

                await startSource(audioBuffer, segment.text, playbackSpeed, thisRequestId, segment.id);
            }

            if (thisRequestId === requestIdRef.current && thisSequenceId === sequenceIdRef.current) {
                resetPlaybackState();
                options?.onComplete?.();
                event.endTiming("total").success().emit();
            }
        } catch (error) {
            if (thisRequestId === requestIdRef.current && thisSequenceId === sequenceIdRef.current) {
                console.error("TTS Sequence Error:", error);
                resetPlaybackState();
                toast.error("Failed to generate speech");
            }
            event.endTiming("total").failure(error instanceof Error ? error : "TTS sequence failed").emit();
        }
    }, [speed, voice, getAudioContext, loadAudio, prefetchAudio, resetPlaybackState, startSource, stopActiveSource]);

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
        <TTSContext.Provider value={{ voice, speed, setVoice, setSpeed, play, playSequence, stop, clearCache, getCacheStats, isPlaying, isLoading, currentText, currentSpeed, activeSegmentId, sequenceIndex, sequenceTotal }}>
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
