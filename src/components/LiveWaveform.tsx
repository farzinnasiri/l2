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

export function LiveWaveform({ audioStream, onStop, onCancel, duration }: LiveWaveformProps) {
    const [audioData, setAudioData] = useState<number[]>(new Array(50).fill(0));
    const analyserRef = useRef<AnalyserNode | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const animationFrameRef = useRef<number | null>(null);

    useEffect(() => {
        if (!audioStream) return;

        // Create audio context and analyser
        const audioContext = new AudioContext();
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

            // Sample 50 bars from the frequency data
            const bars = 50;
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
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ duration: 0.3 }}
                className="fixed bottom-32 left-0 right-0 px-4 z-[60] pointer-events-none"
            >
                <div className="max-w-2xl mx-auto pointer-events-auto">
                    <div className="bg-white/95 dark:bg-black/95 backdrop-blur-2xl border border-black/10 dark:border-white/20 shadow-2xl rounded-3xl p-6">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2">
                                    <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                                    <span className="text-sm font-medium text-foreground">Listening...</span>
                                </div>
                                <span className="text-sm text-muted-foreground font-mono">
                                    {formatDuration(duration)}
                                </span>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={onCancel}
                                className="h-8 w-8 rounded-full"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        {/* Waveform Visualization */}
                        <div className="flex items-center justify-center gap-1 h-32 mb-6">
                            {audioData.map((value, index) => (
                                <motion.div
                                    key={index}
                                    className="flex-1 bg-gradient-to-t from-blue-500 to-purple-500 dark:from-blue-400 dark:to-purple-400 rounded-full min-w-[2px]"
                                    animate={{
                                        height: `${Math.max(value * 100, 8)}%`,
                                    }}
                                    transition={{
                                        duration: 0.1,
                                        ease: 'easeOut',
                                    }}
                                />
                            ))}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-3">
                            <Button
                                onClick={onStop}
                                className="flex-1 h-12 text-base font-semibold bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white shadow-lg"
                            >
                                Stop Recording
                            </Button>
                            <Button
                                onClick={onCancel}
                                variant="outline"
                                className="px-6 h-12 text-base"
                            >
                                Cancel
                            </Button>
                        </div>
                    </div>
                </div>
            </motion.div>
        </AnimatePresence>
    );
}
