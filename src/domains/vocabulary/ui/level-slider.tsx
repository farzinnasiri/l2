"use client";

import { useCallback, useId } from "react";
import { cn } from "@/lib/utils";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import {
    TERM_STATUS_DISPLAY,
    TERM_STATUS_TRACK_COLOR,
    formatReviewCount,
    termStatusDisplay,
} from "@/domains/vocabulary/ui/term-status";

interface LevelSliderProps {
    value: number;
    onChange: (value: number) => void;
    className?: string;
    reviewCount?: number;
}

export function LevelSlider({ value, onChange, className, reviewCount }: LevelSliderProps) {
    const { playSound } = useSoundEffects();
    const labelId = useId();
    const current = termStatusDisplay(value);
    const percent = (value / 4) * 100;

    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        playSound("interaction.subtle");
        onChange(parseInt(e.target.value, 10));
    }, [onChange, playSound]);

    return (
        <div className={cn("w-full", className)}>
            <div className="mb-4 text-center">
                <div id={labelId} className="text-xs font-medium text-muted-foreground">Status</div>
                <div className={cn("text-sm font-semibold", current.textClassName)} aria-live="polite">
                    {current.label}
                </div>
                {reviewCount !== undefined && (
                    <div className="mt-0.5 text-xs text-muted-foreground">{formatReviewCount(reviewCount)}</div>
                )}
            </div>

            <input
                type="range"
                min="0"
                max="4"
                step="1"
                value={value}
                onChange={handleChange}
                aria-labelledby={labelId}
                aria-valuetext={current.label}
                className="level-slider h-2 w-full cursor-pointer appearance-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                style={{
                    background: `linear-gradient(to right, ${current.color} 0%, ${current.color} ${percent}%, ${TERM_STATUS_TRACK_COLOR} ${percent}%, ${TERM_STATUS_TRACK_COLOR} 100%)`,
                    "--thumb-color": current.color,
                } as React.CSSProperties}
            />

            <div className="mt-3 flex justify-between px-2" aria-hidden="true">
                {TERM_STATUS_DISPLAY.map((status, i) => (
                    <div
                        key={status.label}
                        className="w-0.5 h-2 rounded-full"
                        style={{ backgroundColor: i <= value ? current.color : TERM_STATUS_TRACK_COLOR }}
                    />
                ))}
            </div>

            <style jsx>{`
                .level-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    appearance: none;
                    height: 28px;
                    width: 28px;
                    border-radius: 50%;
                    background: var(--card);
                    border: 3px solid var(--thumb-color);
                    box-shadow: 0 2px 8px oklch(0 0 0 / 0.15);
                    cursor: pointer;
                    transition: border-color var(--duration-fast) var(--ease-out-quint), transform var(--duration-press) var(--ease-out-quint);
                }

                .level-slider::-webkit-slider-thumb:active {
                    transform: scale(1.06);
                }

                .level-slider::-moz-range-thumb {
                    height: 24px;
                    width: 24px;
                    border-radius: 50%;
                    background: var(--card);
                    border: 3px solid var(--thumb-color);
                    box-shadow: 0 2px 8px oklch(0 0 0 / 0.15);
                    cursor: pointer;
                    transition: border-color var(--duration-fast) var(--ease-out-quint);
                }

                @media (prefers-reduced-motion: reduce) {
                    .level-slider::-webkit-slider-thumb:active {
                        transform: none;
                    }
                }
            `}</style>
        </div>
    );
}
