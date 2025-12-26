"use client";

import { useCallback, useMemo, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface LevelSliderProps {
    value: number;
    onChange: (value: number) => void;
    className?: string;
    reviewCount?: number;
}

const levelConfig = [
    { text: "New", color: "#94a3b8" },        // Slate Grey
    { text: "Struggling", color: "#f97316" }, // Orange/Coral
    { text: "Practice", color: "#eab308" },   // Gold
    { text: "Confident", color: "#14b8a6" },  // Teal
    { text: "Mastered", color: "#15803d" },   // Emerald
];

export function LevelSlider({ value, onChange, className, reviewCount }: LevelSliderProps) {
    const [isPulsing, setIsPulsing] = useState(false);
    const currentLevel = levelConfig[value] || levelConfig[0];
    const percent = (value / 4) * 100;

    // Trigger pulse animation when value changes
    useEffect(() => {
        setIsPulsing(true);
        const timer = setTimeout(() => setIsPulsing(false), 200);
        return () => clearTimeout(timer);
    }, [value]);

    const trackStyle = useMemo(() => ({
        background: `linear-gradient(to right, ${currentLevel.color} 0%, ${currentLevel.color} ${percent}%, #e2e8f0 ${percent}%, #e2e8f0 100%)`,
    }), [currentLevel.color, percent]);

    const thumbStyle = useMemo(() => ({
        "--thumb-color": currentLevel.color,
    } as React.CSSProperties), [currentLevel.color]);

    const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        onChange(parseInt(e.target.value, 10));
    }, [onChange]);

    return (
        <div className={cn("w-full", className)}>
            {/* Label */}
            <div
                className={cn(
                    "text-center mb-4 transition-all duration-200",
                    isPulsing && "scale-95 opacity-70"
                )}
            >
                <div
                    className="text-sm font-bold uppercase tracking-widest"
                    style={{ color: currentLevel.color }}
                >
                    {currentLevel.text}
                </div>
                {reviewCount !== undefined && (
                    <div className="text-xs text-muted-foreground font-medium mt-1">
                        {reviewCount} reviews
                    </div>
                )}
            </div>

            {/* Slider */}
            <input
                type="range"
                min="0"
                max="4"
                step="1"
                value={value}
                onChange={handleChange}
                className="level-slider w-full h-2 rounded-full appearance-none cursor-pointer outline-none"
                style={{ ...trackStyle, ...thumbStyle }}
            />

            {/* Ticks */}
            <div className="flex justify-between mt-3 px-2">
                {[0, 1, 2, 3, 4].map((i) => (
                    <div
                        key={i}
                        className={cn(
                            "w-0.5 transition-all duration-300",
                            i <= value ? "h-2.5" : "h-2",
                        )}
                        style={{
                            backgroundColor: i <= value ? currentLevel.color : "#cbd5e1",
                        }}
                    />
                ))}
            </div>

            {/* Custom Slider Styles */}
            <style jsx>{`
                .level-slider::-webkit-slider-thumb {
                    -webkit-appearance: none;
                    appearance: none;
                    height: 28px;
                    width: 28px;
                    border-radius: 50%;
                    background: white;
                    border: 3px solid var(--thumb-color);
                    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
                    cursor: pointer;
                    transition: border-color 0.3s ease, transform 0.1s ease, box-shadow 0.3s ease;
                }

                .level-slider::-webkit-slider-thumb:active {
                    transform: scale(1.1);
                    box-shadow: 0 6px 15px rgba(0, 0, 0, 0.2);
                }

                .level-slider::-moz-range-thumb {
                    height: 24px;
                    width: 24px;
                    border-radius: 50%;
                    background: white;
                    border: 3px solid var(--thumb-color);
                    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
                    cursor: pointer;
                    transition: border-color 0.3s ease, transform 0.1s ease;
                }
            `}</style>
        </div>
    );
}

export { levelConfig };
