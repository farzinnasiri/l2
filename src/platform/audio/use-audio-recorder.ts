"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { getMimeType } from '@/platform/audio/encoding';

export interface UseAudioRecorderResult {
    isRecording: boolean;
    startRecording: () => Promise<void>;
    stopRecording: () => Promise<Blob | null>;
    cancelRecording: () => void;
    audioStream: MediaStream | null;
    error: string | null;
    duration: number;
}

export function useAudioRecorder(): UseAudioRecorderResult {
    const [isRecording, setIsRecording] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [duration, setDuration] = useState(0);
    const [audioStream, setAudioStream] = useState<MediaStream | null>(null);

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioStreamRef = useRef<MediaStream | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);

    // Cleanup function to stop all tracks and release resources
    const cleanup = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }

        if (audioStreamRef.current) {
            audioStreamRef.current.getTracks().forEach(track => track.stop());
            audioStreamRef.current = null;
            setAudioStream(null);
        }

        if (durationIntervalRef.current) {
            clearInterval(durationIntervalRef.current);
            durationIntervalRef.current = null;
        }

        chunksRef.current = [];
        setIsRecording(false);
        setDuration(0);
    }, []); // Empty dependency array as we use refs

    // Handle page visibility change - stop recording if user switches tabs
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.hidden && isRecording) {
                cleanup();
                setError('Recording stopped: tab was hidden');
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [isRecording, cleanup]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            cleanup();
        };
    }, [cleanup]);

    const startRecording = async (): Promise<void> => {
        console.log('startRecording called');
        try {
            setError(null);
            chunksRef.current = [];
            setDuration(0);

            console.log('Requesting microphone access...');
            // Request microphone access
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                }
            });
            console.log('Microphone access granted', stream.id);

            setAudioStream(stream);
            audioStreamRef.current = stream;

            // Create MediaRecorder with best supported format
            const mimeType = getMimeType();
            console.log('Using MIME type:', mimeType);

            let mediaRecorder: MediaRecorder;
            try {
                mediaRecorder = new MediaRecorder(stream, { mimeType });
            } catch {
                console.warn(`Failed to create MediaRecorder with ${mimeType}, trying default`);
                mediaRecorder = new MediaRecorder(stream);
            }

            mediaRecorderRef.current = mediaRecorder;

            mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    // console.log('Data available', event.data.size); // noisy
                    chunksRef.current.push(event.data);
                }
            };

            mediaRecorder.onstart = () => {
                console.log('MediaRecorder started');
            };

            mediaRecorder.onerror = (event) => {
                console.error('MediaRecorder error:', event);
                setError('Recording error occurred');
                cleanup();
            };

            mediaRecorder.start(100); // Collect data every 100ms
            console.log('MediaRecorder.start called');
            setIsRecording(true);

            // Start duration counter
            const startTime = Date.now();
            durationIntervalRef.current = setInterval(() => {
                setDuration(Math.floor((Date.now() - startTime) / 1000));
            }, 1000);

        } catch (err) {
            console.error('Error starting recording:', err);
            if (err instanceof Error) {
                if (err.name === 'NotAllowedError') {
                    setError('Microphone access denied. Please grant permission.');
                } else if (err.name === 'NotFoundError') {
                    setError('No microphone found. Please connect a microphone.');
                } else {
                    setError('Failed to start recording: ' + err.message);
                }
            } else {
                setError('Failed to start recording');
            }
            cleanup();
        }
    };

    const stopRecording = (): Promise<Blob | null> => {
        return new Promise((resolve) => {
            const mediaRecorder = mediaRecorderRef.current;

            if (!mediaRecorder || mediaRecorder.state === 'inactive') {
                cleanup();
                resolve(null);
                return;
            }

            mediaRecorder.onstop = () => {
                const mimeType = getMimeType();
                const blob = new Blob(chunksRef.current, { type: mimeType });
                cleanup();
                resolve(blob);
            };

            mediaRecorder.stop();
        });
    };

    const cancelRecording = () => {
        cleanup();
    };

    return {
        isRecording,
        startRecording,
        stopRecording,
        cancelRecording,
        audioStream,
        error,
        duration,
    };
}
