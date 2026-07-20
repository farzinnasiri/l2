"use client";

import React from "react";
import { useTTS } from "@/platform/audio/tts-context";
import { Button } from "@/components/ui/button";
import { Loader2, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/constants/features";
import { Speed } from "@/platform/audio/model";

interface TTSPlayButtonProps {
    text: string;
    className?: string;
    size?: "default" | "sm" | "icon" | "lg";
    speedControls?: boolean;
}

const PLAYBACK_SPEEDS: Array<{ value: Speed; label: string }> = [
    { value: Speed.Slow, label: "Slow" },
    { value: Speed.Normal, label: "Normal" },
    { value: Speed.Fast, label: "Fast" },
];

export function TTSPlayButton({ text, className, size = "icon", speedControls = false }: TTSPlayButtonProps) {
    const { play, stop, speed, isPlaying, isLoading, currentText, currentSpeed } = useTTS();

    // Feature flag check - return null if TTS is disabled
    if (!FEATURES.TTS_ENABLED) {
        return null;
    }

    const isThisActive = currentText === text;
    const isThisLoading = isLoading && isThisActive;
    const isThisPlaying = isPlaying && isThisActive;
    const selectedSpeed = isThisActive ? currentSpeed ?? speed : speed;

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
        play(text, { speedOverride: selectedSpeed });
    };

    const playAtSpeed = (speedOverride: Speed) => {
        play(text, { speedOverride });
    };

    const button = (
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

    if (speedControls && isThisActive) {
        return (
            <div className="flex items-center gap-1 rounded-full bg-background/95 p-1 shadow-sm ring-1 ring-border">
                {button}
                {PLAYBACK_SPEEDS.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        onClick={(event) => {
                            event.stopPropagation();
                            playAtSpeed(option.value);
                        }}
                        className={cn(
                            "h-7 rounded-full px-2.5 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                            selectedSpeed === option.value
                                ? "bg-primary text-primary-foreground"
                                : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
        );
    }

    return (
        button
    );
}
