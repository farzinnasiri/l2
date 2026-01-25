"use client";

import React from "react";
import { useTTS } from "@/components/tts-context";
import { Button } from "@/components/ui/button";
import { Loader2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/constants/features";

interface TTSPlayButtonProps {
    text: string;
    className?: string;
    size?: "default" | "sm" | "icon" | "lg";
}

export function TTSPlayButton({ text, className, size = "icon" }: TTSPlayButtonProps) {
    const { play, stop, isPlaying, isLoading, currentText } = useTTS();

    // Feature flag check - return null if TTS is disabled
    if (!FEATURES.TTS_ENABLED) {
        return null;
    }

    const isThisActive = currentText === text;
    const isThisLoading = isLoading && isThisActive;
    const isThisPlaying = isPlaying && isThisActive;

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();

        // If this text is currently playing, stop it
        if (isThisPlaying) {
            stop();
            return;
        }

        // If loading, do nothing
        if (isThisLoading) return;

        // Otherwise, play this text
        play(text);
    };

    return (
        <Button
            variant="ghost"
            size={size}
            className={cn(
                "rounded-full bg-muted/60 hover:bg-primary/20 hover:text-primary transition-colors",
                (isThisLoading || isThisPlaying) && "text-primary bg-primary/10",
                className
            )}
            onClick={handleClick}
            disabled={isLoading && !isThisActive}
        >
            {isThisLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
            ) : isThisPlaying ? (
                <VolumeX className="h-4 w-4" />
            ) : (
                <Volume2 className="h-4 w-4" />
            )}
            <span className="sr-only">
                {isThisPlaying ? "Stop playback" : "Play pronunciation"}
            </span>
        </Button>
    );
}

