"use client";

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from "react";
import { useAuth } from "@/components/auth-context";
import { useConvexAuth, useConvex } from "convex/react";
import { usePathname } from "next/navigation";
import { api } from "../../convex/_generated/api";

// =============================================================================
// Types
// =============================================================================

interface ContentContextValue {
    unreadCount: number;
    hasStale: boolean;
    isLoading: boolean;
    refreshUnreadCount: () => Promise<void>;
    acknowledgeStale: () => void;
}

const ContentContext = createContext<ContentContextValue | undefined>(undefined);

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

function isStaleAcknowledgedToday(): boolean {
    if (typeof window === 'undefined') return false;
    const ackDate = localStorage.getItem(STALE_ACK_KEY);
    return ackDate === getToday();
}

function setStaleAcknowledgedToday(): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STALE_ACK_KEY, getToday());
}

// =============================================================================
// Provider
// =============================================================================

interface ContentProviderProps {
    children: ReactNode;
}

export function ContentProvider({ children }: ContentProviderProps) {
    const { user } = useAuth();
    const { isAuthenticated, isLoading: convexAuthLoading } = useConvexAuth();
    const convex = useConvex();
    const pathname = usePathname();
    const shouldQuery = !!user && isAuthenticated;
    const [navigationStatus, setNavigationStatus] = useState<{
        unreadCount: number;
        hasStale: boolean;
    } | null>();
    const requestId = useRef(0);
    const inFlightRefresh = useRef<Promise<void> | null>(null);

    // State
    const [staleAcknowledged, setStaleAcknowledged] = useState(isStaleAcknowledgedToday);

    const refreshUnreadCount = useCallback(() => {
        if (!shouldQuery) {
            requestId.current += 1;
            inFlightRefresh.current = null;
            setNavigationStatus(null);
            return Promise.resolve();
        }
        if (inFlightRefresh.current) return inFlightRefresh.current;

        const currentRequest = ++requestId.current;
        const request = convex.query(api.digest.navigationStatus, { localDate: getToday() })
            .then((status) => {
                if (currentRequest !== requestId.current) return;
                setStaleAcknowledged(isStaleAcknowledgedToday());
                setNavigationStatus(status);
            })
            .catch((error) => {
                if (currentRequest !== requestId.current) return;
                console.error("Could not refresh reading status", error);
                setNavigationStatus(null);
            })
            .finally(() => {
                if (inFlightRefresh.current === request) inFlightRefresh.current = null;
            });
        inFlightRefresh.current = request;
        return request;
    }, [convex, shouldQuery]);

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
        setStaleAcknowledgedToday();
        setStaleAcknowledged(true);
    }, []);

    const value: ContentContextValue = {
        unreadCount,
        hasStale,
        isLoading,
        refreshUnreadCount,
        acknowledgeStale,
    };

    return (
        <ContentContext.Provider value={value}>
            {children}
        </ContentContext.Provider>
    );
}

// =============================================================================
// Hook
// =============================================================================

export function useContent() {
    const context = useContext(ContentContext);
    if (!context) {
        throw new Error("useContent must be used within a ContentProvider");
    }
    return context;
}
