"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useConvexAuth, useQuery } from "convex/react";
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
    const shouldQuery = !!user && isAuthenticated && !!learningProfileId;
    const [localDate, setLocalDate] = useState(getToday);
    const navigationStatus = useQuery(
        api.domains.reading.interface.navigationStatus,
        shouldQuery ? { learningProfileId: learningProfileId!, localDate } : "skip",
    );

    // State
    const [staleAcknowledged, setStaleAcknowledged] = useState(false);

    // Convex keeps the count current after reading mutations. Refresh only the
    // browser-owned date and dismissal; focus/navigation need no extra request.
    const refreshUnreadCount = useCallback(async () => {
        setLocalDate(getToday());
        setStaleAcknowledged(isStaleAcknowledgedToday(learningProfileId));
    }, [learningProfileId]);

    useEffect(() => {
        void refreshUnreadCount();
    }, [refreshUnreadCount]);

    useEffect(() => {
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        const timer = window.setTimeout(() => void refreshUnreadCount(), midnight.getTime() - Date.now() + 100);
        return () => window.clearTimeout(timer);
    }, [localDate, refreshUnreadCount]);

    useEffect(() => {
        const handleFocus = () => void refreshUnreadCount();
        window.addEventListener("focus", handleFocus);
        return () => window.removeEventListener("focus", handleFocus);
    }, [refreshUnreadCount]);

    const unreadCount = navigationStatus?.unreadCount ?? 0;
    const hasStale = !!navigationStatus?.hasStale && !staleAcknowledged;
    const isLoading = !!user && (convexAuthLoading || (shouldQuery && navigationStatus === undefined));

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
