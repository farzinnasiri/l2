"use client";

import { Check } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Shared selection vocabulary for onboarding and profile editors.
 *
 * - Single choice uses radio semantics and a round marker with a dot.
 * - Multiple choice uses checkbox semantics and a square marker with a tick.
 * - Selected cards share one tint and border; counts read "N of M selected".
 *
 * Questions may still need different card content; they share these cues.
 */
export type ChoiceMode = "single" | "multiple";

export const CHOICE_CARD_BASE =
    "relative flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition-[background-color,border-color,box-shadow,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50";

export function choiceCardClass(selected: boolean) {
    return cn(
        CHOICE_CARD_BASE,
        selected
            ? "border-primary bg-primary/8 shadow-xs"
            : "border-border bg-card hover:border-primary/40 hover:bg-muted/40",
    );
}

export function ChoiceIndicator({ mode, selected, className }: { mode: ChoiceMode; selected: boolean; className?: string }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "grid size-6 shrink-0 place-items-center border-2 transition-[background-color,border-color] duration-[var(--duration-fast)]",
                mode === "single" ? "rounded-full" : "rounded-md",
                selected ? "border-primary" : "border-border",
                selected && mode === "multiple" && "bg-primary text-primary-foreground",
                className,
            )}
        >
            {selected && (mode === "single"
                ? <span className="size-2.5 rounded-full bg-primary" />
                : <Check className="size-4" strokeWidth={3} />)}
        </span>
    );
}

/**
 * Radio or checkbox group. For single choice, arrow keys move between
 * options and select them, matching native radio behavior.
 */
export function ChoiceGroup({
    mode,
    label,
    labelledBy,
    className,
    children,
}: {
    mode: ChoiceMode;
    label?: string;
    labelledBy?: string;
    className?: string;
    children: ReactNode;
}) {
    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (mode !== "single") return;
        const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"];
        if (!keys.includes(event.key)) return;
        const options = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])'));
        const current = options.indexOf(document.activeElement as HTMLElement);
        if (current < 0) return;
        event.preventDefault();
        const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
        const next = options[(current + step + options.length) % options.length];
        next?.focus();
        next?.click();
    };

    return (
        <div
            role={mode === "single" ? "radiogroup" : "group"}
            aria-label={label}
            aria-labelledby={labelledBy}
            onKeyDown={handleKeyDown}
            className={className}
        >
            {children}
        </div>
    );
}

export function ChoiceCard({
    mode,
    selected,
    onSelect,
    disabled,
    className,
    indicator = true,
    children,
}: {
    mode: ChoiceMode;
    selected: boolean;
    onSelect: () => void;
    disabled?: boolean;
    className?: string;
    /** Hide the marker when the card's own layout carries it. */
    indicator?: boolean;
    children: ReactNode;
}) {
    return (
        <button
            type="button"
            role={mode === "single" ? "radio" : "checkbox"}
            aria-checked={selected}
            disabled={disabled}
            onClick={onSelect}
            className={cn(choiceCardClass(selected), className)}
        >
            {children}
            {indicator && <ChoiceIndicator mode={mode} selected={selected} />}
        </button>
    );
}

export function SelectionCount({ count, max, id }: { count: number; max: number; id?: string }) {
    return (
        <p id={id} className="text-sm text-muted-foreground" aria-live="polite">
            <span className={cn("font-semibold tabular-nums", count > 0 ? "text-foreground" : undefined)}>{count}</span>
            {` of ${max} selected`}
        </p>
    );
}
