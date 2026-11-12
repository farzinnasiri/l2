"use client";

import { TERM_STATUS_TRACK_COLOR, termStatusDisplay } from "@/domains/vocabulary/ui/term-status";

interface LevelProgressRingProps {
    status: number;
    size?: number;
}

export function LevelProgressRing({ status, size = 44 }: LevelProgressRingProps) {
    const config = termStatusDisplay(status);
    const Icon = config.icon;
    const percentage = (status / 4) * 100;

    const strokeWidth = size >= 40 ? 5 : 4;
    const radius = size * 0.45 - strokeWidth / 2 + 1;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div
            className="relative flex shrink-0 items-center justify-center"
            style={{ width: size, height: size }}
            role="img"
            aria-label={`Status: ${config.label}`}
        >
            <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={TERM_STATUS_TRACK_COLOR}
                    strokeWidth={strokeWidth}
                    fill="none"
                    strokeDasharray={status === 0 ? "2 2" : "none"}
                />
                {status > 0 && (
                    <circle
                        cx={size / 2}
                        cy={size / 2}
                        r={radius}
                        stroke={config.color}
                        strokeWidth={strokeWidth}
                        fill="none"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-[stroke-dashoffset,stroke] duration-[var(--duration-surface)] ease-[var(--ease-out-quint)]"
                    />
                )}
            </svg>
            <Icon
                className="relative size-3.5"
                style={{ color: config.color }}
                strokeWidth={status === 4 ? 3 : 2}
                aria-hidden="true"
            />
        </div>
    );
}
