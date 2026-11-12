"use client";

import { useEffect, useRef } from "react";

/**
 * Lets browser Back close an in-page overlay (reader, full-screen session)
 * without changing the URL. Opening pushes one same-URL history entry;
 * Back pops it and closes the overlay. Closing from the UI removes the entry
 * again so Back does not need to be pressed twice.
 *
 * The push is deferred one task so React StrictMode's mount/unmount/mount
 * cycle never leaves an orphaned entry.
 */
export function useHistoryDismiss(open: boolean, onDismiss: () => void) {
    const dismissRef = useRef(onDismiss);
    useEffect(() => {
        dismissRef.current = onDismiss;
    }, [onDismiss]);

    useEffect(() => {
        if (!open || typeof window === "undefined") return;
        const marker = `l2-overlay-${Math.random().toString(36).slice(2)}`;
        let pushed = false;
        let poppedByBrowser = false;

        const timer = window.setTimeout(() => {
            window.history.pushState({ ...window.history.state, l2Overlay: marker }, "");
            pushed = true;
        }, 0);

        const handlePopState = () => {
            if (!pushed || window.history.state?.l2Overlay === marker) return;
            poppedByBrowser = true;
            dismissRef.current();
        };
        window.addEventListener("popstate", handlePopState);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("popstate", handlePopState);
            // Only unwind our own entry; a route change has already replaced it.
            if (pushed && !poppedByBrowser && window.history.state?.l2Overlay === marker) {
                window.history.back();
            }
        };
    }, [open]);
}
