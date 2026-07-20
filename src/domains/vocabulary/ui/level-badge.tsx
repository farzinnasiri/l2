"use client";

import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

interface LevelBadgeProps {
    status: number;
    showLabel?: boolean;
    className?: string;
}

const levelConfig: Record<number, { label: string; className: string; icon?: boolean }> = {
    0: { label: "New", className: "bg-slate-400/20 text-slate-500 border-slate-400/30" },
    1: { label: "Struggling", className: "bg-orange-500/20 text-orange-600 border-orange-500/30" },
    2: { label: "Practice", className: "bg-yellow-500/20 text-yellow-600 border-yellow-500/30" },
    3: { label: "Confident", className: "bg-teal-500/20 text-teal-600 border-teal-500/30" },
    4: { label: "Mastered", className: "bg-green-600/20 text-green-700 border-green-600/30", icon: true },
};

export function LevelBadge({ status, showLabel = true, className }: LevelBadgeProps) {
    const config = levelConfig[status] || levelConfig[0];

    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                config.className,
                className
            )}
        >
            {config.icon && <Check className="h-3 w-3" />}
            {showLabel ? config.label : `Level ${status}`}
        </span>
    );
}

export { levelConfig };
