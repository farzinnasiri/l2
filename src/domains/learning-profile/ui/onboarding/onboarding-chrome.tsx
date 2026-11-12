"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

/**
 * Bottom clearance every onboarding step reserves so its last choice stays
 * reachable above the footer, including the home-indicator safe area.
 */
export const ONBOARDING_FOOTER_CLEARANCE = "pb-[calc(7.5rem+env(safe-area-inset-bottom))]";

type OnboardingFooterProps = {
    onBack?: () => void;
    backLabel?: string;
    primaryLabel: ReactNode;
    onPrimary: () => void;
    primaryDisabled?: boolean;
    /** Shown beside the primary action, e.g. a selection count. */
    status?: ReactNode;
};

/**
 * The one onboarding action bar: Back on the left, the step's primary action
 * on the right, on a solid surface so it never sits over unreachable content.
 * Portaled so step transitions (transforms) cannot re-anchor it.
 */
export function OnboardingFooter({
    onBack,
    backLabel = "Back",
    primaryLabel,
    onPrimary,
    primaryDisabled = false,
    status,
}: OnboardingFooterProps) {
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    if (!mounted) return null;

    return createPortal(
        <div
            data-onboarding-footer
            className="fixed inset-x-0 bottom-0 z-[60] border-t border-border/60 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md supports-[backdrop-filter]:bg-background/85"
        >
            <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3 sm:px-6 sm:py-4">
                {onBack ? (
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={onBack}
                        className="h-12 rounded-full px-4 text-muted-foreground hover:text-foreground"
                    >
                        <ChevronLeft className="size-5" />
                        {backLabel}
                    </Button>
                ) : <span />}
                <div className="ml-auto flex min-w-0 items-center gap-3">
                    {status && <span className="hidden text-sm text-muted-foreground sm:inline" aria-live="polite">{status}</span>}
                    <Button
                        type="button"
                        size="lg"
                        onClick={onPrimary}
                        disabled={primaryDisabled}
                        className="h-12 rounded-full px-6 text-base font-semibold"
                    >
                        {primaryLabel}
                        <ArrowRight className="size-5" />
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
    );
}

type OnboardingTopBarProps = {
    progress: number;
    stepLabel: string;
    onCancel?: () => void;
    cancelLabel?: string;
    className?: string;
};

/** Global progress for the whole setup, with an optional exit. */
export function OnboardingTopBar({ progress, stepLabel, onCancel, cancelLabel = "Cancel setup", className }: OnboardingTopBarProps) {
    return (
        <div className={cn(
            "fixed inset-x-0 top-0 z-50 border-b border-border/40 bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md supports-[backdrop-filter]:bg-background/75",
            className,
        )}>
            <div className="mx-auto flex w-full max-w-2xl items-center gap-3 px-4 py-3 sm:px-6">
                <Progress value={progress} aria-label={stepLabel} className="h-1.5 min-w-0 flex-1 bg-muted" />
                <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{stepLabel}</span>
                {onCancel && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onCancel}
                        className="h-10 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                    >
                        <X className="size-4" />
                        {cancelLabel}
                    </Button>
                )}
            </div>
        </div>
    );
}
