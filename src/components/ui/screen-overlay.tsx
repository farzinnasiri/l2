"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

/**
 * Elements that must leave the tab order and accessibility tree while a
 * full-screen surface covers them. The non-modal L2 companion is deliberately
 * not marked, so it stays usable above a reader it is discussing.
 */
export const SCREEN_INERT_ATTRIBUTE = "data-screen-inert";

let activeScreens = 0;

function setBackgroundInert(inert: boolean) {
    document.querySelectorAll<HTMLElement>(`[${SCREEN_INERT_ATTRIBUTE}]`).forEach((element) => {
        element.inert = inert;
    });
}

type ScreenOverlayProps = Omit<HTMLMotionProps<"div">, "role"> & {
    /** Accessible name for the surface. */
    label: string;
    /** Called for Escape pressed inside the surface (not inside portaled children). */
    onEscapeKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
    /** Element to focus on entry; falls back to the surface itself. */
    initialFocusRef?: React.RefObject<HTMLElement | null>;
};

/**
 * A full-screen in-app surface (reader, focused session) that is not a modal
 * dialog: it isolates the covered page with `inert`, takes focus on entry,
 * returns it on exit and reports Escape, while leaving the companion usable.
 * Pair with `useHistoryDismiss` so browser Back closes it.
 */
export function ScreenOverlay({
    label,
    onEscapeKeyDown,
    initialFocusRef,
    className,
    children,
    onKeyDown,
    ...props
}: ScreenOverlayProps) {
    const containerRef = React.useRef<HTMLDivElement>(null);
    const reduceMotion = useReducedMotion();
    const [mounted, setMounted] = React.useState(false);

    React.useEffect(() => setMounted(true), []);

    React.useEffect(() => {
        if (!mounted) return;
        const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        activeScreens += 1;
        setBackgroundInert(true);
        const target = initialFocusRef?.current ?? containerRef.current;
        target?.focus({ preventScroll: true });
        return () => {
            activeScreens = Math.max(0, activeScreens - 1);
            if (activeScreens === 0) setBackgroundInert(false);
            if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
        };
        // Focus is taken once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mounted]);

    if (!mounted) return null;

    return createPortal(
        <motion.div
            ref={containerRef}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: reduceMotion ? 0 : 0.2, ease: MOTION_EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: reduceMotion ? 0 : 0.14, ease: MOTION_EASE_OUT } }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                if (
                    event.key === "Escape"
                    && !event.defaultPrevented
                    && containerRef.current?.contains(event.target as Node)
                ) {
                    onEscapeKeyDown?.(event);
                }
            }}
            className={cn("fixed inset-0 z-50 bg-background outline-none", className)}
            {...props}
        >
            {children}
        </motion.div>,
        document.body,
    );
}
