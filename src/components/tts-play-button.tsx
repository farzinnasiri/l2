"use client";

import React from "react";
import { useTTS } from "@/components/tts-context";
import { Button } from "@/components/ui/button";
import { Loader2, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { FEATURES } from "@/constants/features";

interface TTSPlayButtonProps {
    text: string;
    className?: string;
    size?: "default" | "sm" | "icon" | "lg";
}

export function TTSPlayButton({ text, className, size = "icon" }: TTSPlayButtonProps) {
    const { play, isPlaying, isLoading, currentText } = useTTS();

    // Feature flag check - return null if TTS is disabled
    if (!FEATURES.TTS_ENABLED) {
        return null;
    }

    const isThisActive = currentText === text;
    const isThisLoading = isLoading && isThisActive;
    const isThisPlaying = isPlaying && isThisActive;

    const handlePlay = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();

        if (isThisLoading || isThisPlaying) return;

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
            onClick={handlePlay}
            disabled={isLoading && !isThisActive}
        >
            {isThisLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
            ) : isThisPlaying ? (
                <Volume2 className="h-4 w-4 animate-pulse" />
            ) : (
                <Volume2 className="h-4 w-4" />
            )}
            <span className="sr-only">Play pronunciation</span>
        </Button>
    );
}
