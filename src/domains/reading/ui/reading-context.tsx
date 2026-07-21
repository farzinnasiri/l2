"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useConvexAuth, useConvex } from "convex/react";
import { usePathname } from "next/navigation";
import { api } from "../../../../convex/_generated/api";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

// =============================================================================
// Types
// =============================================================================

interface ReadingNavigationContextValue {
    unreadCount: number;
    hasStale: boolean;
    isLoading: boolean;
    refreshUnreadCount: () => Promise<void>;
    acknowledgeStale: () => void;
}

const ReadingNavigationContext = createContext<ReadingNavigationContextValue | undefined>(undefined);

// =============================================================================
// Helpers
// =============================================================================

const STALE_ACK_KEY = "l2_stale_acknowledged_date";

function getToday(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function isStaleAcknowledgedToday(learningProfileId: string | null): boolean {
    if (typeof window === 'undefined') return false;
    const ackDate = localStorage.getItem(`${STALE_ACK_KEY}:${learningProfileId ?? "none"}`);
    return ackDate === getToday();
}

function setStaleAcknowledgedToday(learningProfileId: string | null): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(`${STALE_ACK_KEY}:${learningProfileId ?? "none"}`, getToday());
}

// =============================================================================
// Provider
// =============================================================================

interface ReadingProviderProps {
    children: ReactNode;
}

export function ReadingProvider({ children }: ReadingProviderProps) {
    const { user } = useAuth();
    const { learningProfileId } = useLanguage();
    const { isAuthenticated, isLoading: convexAuthLoading } = useConvexAuth();
    const convex = useConvex();
    const pathname = usePathname();
    const shouldQuery = !!user && isAuthenticated && !!learningProfileId;
    const [navigationStatus, setNavigationStatus] = useState<{
        unreadCount: number;
        hasStale: boolean;
    } | null>();
    const requestId = useRef(0);
    const inFlightRefresh = useRef<{ key: string; request: Promise<void> } | null>(null);

    // State
    const [staleAcknowledged, setStaleAcknowledged] = useState(false);

    const refreshUnreadCount = useCallback(() => {
        if (!shouldQuery) {
            requestId.current += 1;
            inFlightRefresh.current = null;
            setNavigationStatus(null);
            return Promise.resolve();
        }
        const key = String(learningProfileId);
        if (inFlightRefresh.current?.key === key) return inFlightRefresh.current.request;

        const currentRequest = ++requestId.current;
        const request = convex.query(api.domains.reading.interface.navigationStatus, {
            learningProfileId: learningProfileId!,
            localDate: getToday(),
        })
            .then((status) => {
                if (currentRequest !== requestId.current) return;
                setStaleAcknowledged(isStaleAcknowledgedToday(learningProfileId));
                setNavigationStatus(status);
            })
            .catch((error) => {
                if (currentRequest !== requestId.current) return;
                console.error("Could not refresh reading status", error);
                setNavigationStatus(null);
            })
            .finally(() => {
                if (inFlightRefresh.current?.request === request) inFlightRefresh.current = null;
            });
        inFlightRefresh.current = { key, request };
        return request;
    }, [convex, learningProfileId, shouldQuery]);

    useEffect(() => {
        void refreshUnreadCount();
    }, [pathname, refreshUnreadCount]);

    useEffect(() => {
        const handleFocus = () => void refreshUnreadCount();
        window.addEventListener("focus", handleFocus);
        return () => window.removeEventListener("focus", handleFocus);
    }, [refreshUnreadCount]);

    const unreadCount = navigationStatus?.unreadCount ?? 0;
    const hasStale = !!navigationStatus?.hasStale && !staleAcknowledged;
    const isLoading = user ? convexAuthLoading || navigationStatus === undefined : false;

    // Acknowledge stale content (dismiss prompt)
    const acknowledgeStale = useCallback(() => {
        setStaleAcknowledgedToday(learningProfileId);
        setStaleAcknowledged(true);
    }, [learningProfileId]);

    const value: ReadingNavigationContextValue = {
        unreadCount,
        hasStale,
        isLoading,
        refreshUnreadCount,
        acknowledgeStale,
    };

    return (
        <ReadingNavigationContext.Provider value={value}>
            {children}
        </ReadingNavigationContext.Provider>
    );
}

// =============================================================================
// Hook
// =============================================================================

export function useReadingNavigation() {
    const context = useContext(ReadingNavigationContext);
    if (!context) {
        throw new Error("useReadingNavigation must be used within a ReadingProvider");
    }
    return context;
}
