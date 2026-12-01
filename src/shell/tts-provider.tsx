"use client";

import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Speed } from "@/platform/audio/model";
import { DEFAULT_VOICE, VOICES } from "@/platform/audio/tts-config";
import { decodeAudioData, decodeBase64ToBytes, OPENAI_AUDIO_SAMPLE_RATE } from "@/platform/audio/encoding";
import { useLanguage, LANGUAGES } from "@/domains/learning-profile/ui/language-context";
import { toast } from "sonner";
import { ttsCache } from "@/platform/audio/tts-cache";
import { useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { createWideEvent } from "@/platform/observability/wide-events";
import {
    TTSContextProvider,
    type TTSPlayOptions,
    type TTSSequenceOptions,
    type TTSSegment,
} from "@/platform/audio/tts-context";

function getCacheKey(text: string, voice: string, speed: Speed, language: string): string {
    return `language-aware-v2|${text}|${voice}|${speed}|${language}`;
}

type AudioContextWindow = Window & typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
};

export function TTSProvider({ children }: { children: React.ReactNode }) {
    const { language, profile } = useLanguage();
    const pathname = usePathname();
    const readyProfileId = profile?.setupStatus === "completed" ? profile.learningProfileId : null;
    const speechProfile = useRef(readyProfileId);
    useLayoutEffect(() => { speechProfile.current = readyProfileId; }, [readyProfileId]);
    const generateSpeech = useAction(api.platform.ai.interface.generateSpeech);
    const [voice, setVoice] = useState<string>(DEFAULT_VOICE);
    const [speed, setSpeed] = useState<Speed>(Speed.Normal);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isPaused, setIsPaused] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [currentText, setCurrentText] = useState<string | null>(null);
    const [currentSpeed, setCurrentSpeed] = useState<Speed | null>(null);
    const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
    const [activeSourceSegmentId, setActiveSourceSegmentId] = useState<string | null>(null);
    const [sequenceIndex, setSequenceIndex] = useState<number | null>(null);

    // Audio Context Ref - created lazily
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
    const playbackResolveRef = useRef<(() => void) | null>(null);
    const inFlightAudioRef = useRef(new Map<string, Promise<string | null>>());

    // Request ID to track the latest play request and ignore stale results
    const requestIdRef = useRef<number>(0);
    const sequenceIdRef = useRef<number>(0);

    useEffect(() => {
        setVoice(profile?.voice && VOICES.some((candidate) => candidate.id === profile.voice)
            ? profile.voice
            : DEFAULT_VOICE);
        setSpeed(profile?.speed && Object.values(Speed).includes(profile.speed as Speed)
            ? profile.speed as Speed
            : Speed.Normal);
    }, [profile?.learningProfileId, profile?.speed, profile?.voice]);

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
        setIsPaused(false);
        setIsLoading(false);
        setCurrentText(null);
        setCurrentSpeed(null);
        setActiveSegmentId(null);
        setActiveSourceSegmentId(null);
        setSequenceIndex(null);
    }, []);

    const stop = useCallback(() => {
        requestIdRef.current++;
        sequenceIdRef.current++;
        stopActiveSource();
        resetPlaybackState();
    }, [resetPlaybackState, stopActiveSource]);

    const pause = useCallback(async () => {
        const ctx = audioContextRef.current;
        const source = sourceNodeRef.current;
        if (!ctx || !source || ctx.state !== "running") return;

        try {
            await ctx.suspend();
            setIsPlaying(false);
            setIsPaused(true);
        } catch (error) {
            console.error("TTS Pause Error:", error);
            toast.error("Could not pause audio");
        }
    }, []);

    const resume = useCallback(async () => {
        const ctx = audioContextRef.current;
        const source = sourceNodeRef.current;
        if (!ctx || !source || ctx.state !== "suspended") return;

        try {
            await ctx.resume();
            if (!sourceNodeRef.current) {
                setIsPaused(false);
                return;
            }
            setIsPaused(false);
            setIsPlaying(true);
        } catch (error) {
            console.error("TTS Resume Error:", error);
            toast.error("Could not resume audio");
        }
    }, []);

    const loadAudio = useCallback(async (text: string, playbackSpeed: Speed, languageOverride?: string) => {
        if (!readyProfileId || speechProfile.current !== readyProfileId) return null;
        const languageName = languageOverride ?? LANGUAGES[language].label;
        const cacheKey = getCacheKey(text, voice, playbackSpeed, languageName);

        const pending = inFlightAudioRef.current.get(cacheKey);
        if (pending) return await pending;

        const request = (async () => {
            let base64Audio = await ttsCache.get(cacheKey);
            if (!base64Audio) {
                // Cache reads are async: setup/profile may have changed while awaiting them.
                if (speechProfile.current !== readyProfileId) return null;
                base64Audio = await generateSpeech({ text, speed: playbackSpeed, voiceId: voice, language: languageName });
                if (!base64Audio) {
                    throw new Error("TTS action returned no audio");
                }
                await ttsCache.set(cacheKey, base64Audio);
            }
            return base64Audio;
        })();
        inFlightAudioRef.current.set(cacheKey, request);

        try {
            return await request;
        } finally {
            if (inFlightAudioRef.current.get(cacheKey) === request) {
                inFlightAudioRef.current.delete(cacheKey);
            }
        }
    }, [generateSpeech, language, readyProfileId, voice]);

    const prefetchAudio = useCallback(async (text: string, playbackSpeed: Speed, languageOverride?: string) => {
        try {
            await loadAudio(text, playbackSpeed, languageOverride);
        } catch (error) {
            console.warn("TTS prefetch failed:", error);
        }
    }, [loadAudio]);

    const prefetch = useCallback(async (text: string, options?: TTSPlayOptions) => {
        if (!readyProfileId || !text.trim()) return;
        await prefetchAudio(text, options?.speedOverride ?? speed, options?.languageOverride);
    }, [prefetchAudio, readyProfileId, speed]);

    const startSource = useCallback((
        audioBuffer: AudioBuffer,
        text: string,
        playbackSpeed: Speed,
        requestId: number,
        segmentId: string | null,
        telephone = false,
    ) => {
        const ctx = getAudioContext();
        if (!ctx) return Promise.resolve();

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        const filters: BiquadFilterNode[] = [];
        if (telephone) {
            const high = ctx.createBiquadFilter();
            high.type = "highpass";
            high.frequency.value = 300;
            const low = ctx.createBiquadFilter();
            low.type = "lowpass";
            low.frequency.value = 3400;
            source.connect(high).connect(low).connect(ctx.destination);
            filters.push(high, low);
        } else source.connect(ctx.destination);

        sourceNodeRef.current = source;

        return new Promise<void>((resolve) => {
            playbackResolveRef.current = resolve;

            source.onended = () => {
                source.disconnect();
                filters.forEach((filter) => filter.disconnect());
                if (sourceNodeRef.current === source) {
                    setIsPlaying(false);
                    setIsPaused(false);
                    if (segmentId === null) {
                        setCurrentText(null);
                        setCurrentSpeed(null);
                        setActiveSegmentId(null);
                        setActiveSourceSegmentId(null);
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
            setIsPaused(false);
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
    }, [pathname, readyProfileId, stop]);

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

    const play = useCallback(async (text: string, options?: TTSPlayOptions) => {
        if (!readyProfileId || !text.trim()) return;
        const playbackSpeed = options?.speedOverride ?? speed;

        const ctx = getAudioContext();
        if (!ctx) {
            toast.error("Audio not supported");
            return;
        }

        // Increment request ID for this new play request
        const thisRequestId = ++requestIdRef.current;
        sequenceIdRef.current++;
        stopActiveSource(); // Stop any currently playing audio

        setIsLoading(true);
        setIsPaused(false);
        setCurrentText(text);
        setCurrentSpeed(playbackSpeed);
        setActiveSegmentId(null);
        setActiveSourceSegmentId(null);
        setSequenceIndex(null);
        const event = createWideEvent("tts_playback")
            .set("tts.sequence", false)
            .set("tts.speed", playbackSpeed)
            .set("tts.voice", voice)
            .set("tts.character_count", text.length)
            .startTiming("total");
        const abandon = () => event
            .set("tts.outcome", "abandoned")
            .endTiming("total")
            .success()
            .emit();

        try {
            // Resume inside the error boundary so browser-policy failures reset the UI.
            if (ctx.state === 'suspended') {
                await ctx.resume();
            }

            if (thisRequestId !== requestIdRef.current) return void abandon();

            const base64Audio = await loadAudio(text, playbackSpeed, options?.languageOverride);

            // Check if this request is still the active one
            if (thisRequestId !== requestIdRef.current) {
                // A newer play request has been made, ignore this result
                return void abandon();
            }

            // Decode raw PCM directly instead of waiting on compressed audio decoding.
            if (!base64Audio) { resetPlaybackState(); return void abandon(); }
            const audioBytes = decodeBase64ToBytes(base64Audio);
            const audioBuffer = await decodeAudioData(audioBytes, ctx, OPENAI_AUDIO_SAMPLE_RATE);

            // Double-check after async decoding
            if (thisRequestId !== requestIdRef.current) {
                return void abandon();
            }

            await startSource(audioBuffer, text, playbackSpeed, thisRequestId, null, options?.telephone);
            if (thisRequestId !== requestIdRef.current) return void abandon();
            event.set("tts.outcome", "completed");
            event.endTiming("total").success().emit();

        } catch (error) {
            if (thisRequestId !== requestIdRef.current) return void abandon();
            // Only handle error if this is still the active request
            console.error("TTS Error:", error);
            resetPlaybackState();
            toast.error("Failed to generate speech");
            event.endTiming("total").failure(error instanceof Error ? error : "TTS playback failed").emit();
        }
    }, [readyProfileId, speed, voice, getAudioContext, loadAudio, resetPlaybackState, startSource, stopActiveSource]);

    const playSequence = useCallback(async (segments: TTSSegment[], options?: TTSSequenceOptions) => {
        if (!readyProfileId) return;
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

        const thisRequestId = ++requestIdRef.current;
        const thisSequenceId = ++sequenceIdRef.current;
        stopActiveSource();

        setSequenceIndex(startIndex);
        const event = createWideEvent("tts_playback")
            .set("tts.sequence", true)
            .set("tts.speed", playbackSpeed)
            .set("tts.voice", voice)
            .set("tts.segment_count", playableSegments.length - startIndex)
            .set("surface.kind", options?.telemetryContext?.surface ?? "none")
            .set("surface.session_id", options?.telemetryContext?.sessionId ?? "none")
            .set("learner.proficiency", options?.telemetryContext?.proficiencyLevel ?? 0)
            .set("content.target_level", options?.telemetryContext?.targetLevel ?? 0)
            .set("content.difficulty", options?.telemetryContext?.difficulty ?? "none")
            .startTiming("total");
        const abandon = () => event
            .set("tts.outcome", "abandoned")
            .endTiming("total")
            .success()
            .emit();

        try {
            if (ctx.state === 'suspended') {
                await ctx.resume();
            }

            if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return void abandon();

            for (let index = startIndex; index < playableSegments.length; index++) {
                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return void abandon();

                const segment = playableSegments[index];
                setIsLoading(true);
                setIsPlaying(false);
                setIsPaused(false);
                setCurrentText(segment.text);
                setCurrentSpeed(playbackSpeed);
                setActiveSegmentId(segment.id);
                setActiveSourceSegmentId(segment.sourceSegmentId ?? segment.id);
                setSequenceIndex(index);

                const base64Audio = await loadAudio(segment.text, playbackSpeed, segment.language);

                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return void abandon();

                if (!base64Audio) { resetPlaybackState(); return void abandon(); }
                const audioBytes = decodeBase64ToBytes(base64Audio);
                const audioBuffer = await decodeAudioData(audioBytes, ctx, OPENAI_AUDIO_SAMPLE_RATE);

                if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return void abandon();

                const nextSegment = playableSegments[index + 1];
                if (nextSegment) {
                    void prefetchAudio(nextSegment.text, playbackSpeed, nextSegment.language);
                }

                await startSource(audioBuffer, segment.text, playbackSpeed, thisRequestId, segment.id, options?.telephone);
            }

            if (thisRequestId === requestIdRef.current && thisSequenceId === sequenceIdRef.current) {
                resetPlaybackState();
                options?.onComplete?.();
                event.set("tts.outcome", "completed");
                event.endTiming("total").success().emit();
            } else {
                abandon();
            }
        } catch (error) {
            if (thisRequestId !== requestIdRef.current || thisSequenceId !== sequenceIdRef.current) return void abandon();
            console.error("TTS Sequence Error:", error);
            resetPlaybackState();
            toast.error("Failed to generate speech");
            event.endTiming("total").failure(error instanceof Error ? error : "TTS sequence failed").emit();
        }
    }, [readyProfileId, speed, voice, getAudioContext, loadAudio, prefetchAudio, resetPlaybackState, startSource, stopActiveSource]);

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
        <TTSContextProvider value={{ voice, speed, setVoice, setSpeed, play, playSequence, prefetch, pause, resume, stop, clearCache, getCacheStats, isPlaying, isPaused, isLoading, currentText, currentSpeed, activeSegmentId, activeSourceSegmentId, sequenceIndex }}>
            {children}
        </TTSContextProvider>
    );
}
