"use client";

import { BatteryCharging } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/**
 * The one Battery color mapping for the header capsule and Consistency meter.
 * An empty Battery is neutral, not a warning: a newcomer has nothing to fix.
 */
export function batteryLevel(value: number) {
  const percentage = Math.max(0, Math.min(100, Math.round(value)));
  if (percentage === 0) {
    return { percentage, color: "var(--muted-foreground)", fillClassName: "bg-muted-foreground/40", textClassName: "text-muted-foreground" };
  }
  if (percentage < 65) {
    return { percentage, color: "var(--learning-warning)", fillClassName: "bg-learning-warning", textClassName: "text-learning-warning-foreground" };
  }
  if (percentage < 85) {
    return { percentage, color: "var(--success)", fillClassName: "bg-success", textClassName: "text-success-foreground" };
  }
  return { percentage, color: "var(--primary)", fillClassName: "bg-primary", textClassName: "text-primary" };
}

export function LanguageBatteryBar({ value, className }: { value: number; className?: string }) {
  const level = batteryLevel(value);
  return (
    <div aria-hidden="true" className={cn("h-2.5 overflow-hidden rounded-full bg-muted", className)}>
      <div
        className={cn("h-full rounded-full transition-[width] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]", level.fillClassName)}
        style={{ width: `${level.percentage}%` }}
      />
    </div>
  );
}

export function LanguageBatteryMeter({ value }: { value: number }) {
  const level = batteryLevel(value);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BatteryCharging className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Language battery</h2>
        </div>
        <span className="text-xl font-bold tabular-nums">{level.percentage}%</span>
      </div>
      <LanguageBatteryBar value={value} className="mt-3" />
    </div>
  );
}

export function LanguageBatteryIndicator({ value }: { value: number }) {
  const level = batteryLevel(value);
  return (
    <TooltipProvider delayDuration={450}>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            role="img"
            aria-label={`Language battery ${level.percentage} percent`}
            className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-full px-1.5", level.textClassName)}
          >
            <span className="relative block h-3.5 w-7 rounded-[4px] border-2 border-current p-[2px]">
              <span
                className={cn("block h-full min-w-px rounded-[1px] transition-[width] duration-[var(--duration-ui)] ease-[var(--ease-out-quint)]", level.fillClassName)}
                style={{ width: `${level.percentage}%` }}
              />
              <span className="absolute -right-[4px] top-1/2 h-1.5 w-[2px] -translate-y-1/2 rounded-r-sm bg-current" />
            </span>
            <span className="text-[11px] font-bold tabular-nums text-foreground">{level.percentage}%</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>Language battery</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
