"use client";

import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';

interface LiveWaveformProps {
    audioStream: MediaStream | null;
    onStop: () => void;
    onCancel: () => void;
    duration: number;
}

type AudioContextWindow = Window & typeof globalThis & {
    webkitAudioContext?: typeof AudioContext;
};

export function LiveWaveform({ audioStream, onStop, onCancel, duration }: LiveWaveformProps) {
    // Sample fewer bars for better responsiveness and visibility
    const [audioData, setAudioData] = useState<number[]>(new Array(60).fill(0));
    const analyserRef = useRef<AnalyserNode | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    useEffect(() => {
        if (!audioStream) return;

        // Create audio context and analyser
        const AudioContextClass = window.AudioContext || (window as AudioContextWindow).webkitAudioContext;
        if (!AudioContextClass) return;

        const audioContext = new AudioContextClass();

        // Resume context if suspended (browser requirement)
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamSource(audioStream);

        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.8;
        source.connect(analyser);

        audioContextRef.current = audioContext;
        analyserRef.current = analyser;

        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        // Animation loop to update waveform
        const updateWaveform = () => {
            if (!analyserRef.current) return;

            analyserRef.current.getByteFrequencyData(dataArray);

            const bars = 60;
            const step = Math.floor(bufferLength / bars);
            const newAudioData = [];

            for (let i = 0; i < bars; i++) {
                const index = i * step;
                // Normalize to 0-1 range and amplify for better visualization
                const value = (dataArray[index] / 255) * 1.5;
                newAudioData.push(Math.min(value, 1));
            }

            setAudioData(newAudioData);
            animationFrameRef.current = requestAnimationFrame(updateWaveform);
        };

        updateWaveform();

        // Cleanup
        return () => {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            if (audioContextRef.current) {
                audioContextRef.current.close();
            }
        };
    }, [audioStream]);

    const formatDuration = (seconds: number): string => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex items-center justify-between gap-[2px] h-10 w-full overflow-hidden">
            {audioData.map((value, index) => (
                <motion.div
                    key={index}
                    className="flex-1 bg-foreground/20 dark:bg-foreground/20 rounded-full max-w-[4px] min-w-[1px]"
                    animate={{
                        height: `${Math.min(Math.max(value * 100, 10), 100)}%`,
                        // Use active color for high amplitude
                        // backgroundColor: value > 0.2 ? 'var(--primary)' : undefined,
                        // Note: We'll rely on parent color or generic foreground for base, 
                        // and perhaps a specific color for active bars if we can access the theme.
                        // For now, let's use a simple opacity approach which looks elegant.
                        opacity: Math.max(0.2, value * 2)
                    }}
                    transition={{
                        duration: 0.1,
                        ease: 'easeOut',
                    }}
                />
            ))}
        </div>
    );
}
