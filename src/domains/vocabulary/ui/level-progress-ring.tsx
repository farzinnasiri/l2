"use client";

import { Check, Star, Zap, Activity, GraduationCap, LucideIcon } from "lucide-react";

interface LevelProgressRingProps {
    status: number;
    size?: number;
}

const levelConfig: Record<number, { text: string, color: string, icon: LucideIcon }> = {
    0: { text: "New", color: "#94a3b8", icon: Star },
    1: { text: "Struggling", color: "#f97316", icon: Zap },
    2: { text: "Practice", color: "#eab308", icon: Activity },
    3: { text: "Confident", color: "#14b8a6", icon: GraduationCap },
    4: { text: "Mastered", color: "#15803d", icon: Check },
};

export function LevelProgressRing({ status, size = 44 }: LevelProgressRingProps) {
    const config = levelConfig[status] || levelConfig[0];
    const Icon = config.icon;
    const percentage = (status / 4) * 100;

    // SVG circle calculations
    const strokeWidth = 5;
    const radius = size * 0.45;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg
                width={size}
                height={size}
                className="transform -rotate-90 absolute inset-0"
            >
                {/* Background ring */}
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="#e2e8f0"
                    strokeWidth={strokeWidth}
                    fill="none"
                    strokeDasharray={status === 0 ? "2 2" : "none"}
                />

                {/* Progress ring */}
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
                        className="transition-all duration-500 ease-out"
                    />
                )}
            </svg>

            {/* Icon inside */}
            <div
                className="relative z-10 flex items-center justify-center"
                style={{ color: config.color }}
            >
                <Icon className="w-3.5 h-3.5" strokeWidth={status === 4 ? 3 : 2} />
            </div>
        </div>
    );
}

export { levelConfig };
