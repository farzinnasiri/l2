"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";
import { useAuth } from "@/components/auth-context";
import { ContentItem } from "@/types/content";
import { FEED_CONFIG } from "@/constants/feed";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { contentItemFromDoc } from "@/lib/convex-mappers";

// =============================================================================
// Types
// =============================================================================

interface ContentContextValue {
    // Data
    items: ContentItem[];
    unreadCount: number;
    hasStale: boolean;

    // Loading states
    isLoading: boolean;
    isGenerating: boolean;

    // Actions
    refreshItems: () => Promise<void>;
    refreshUnreadCount: () => Promise<void>;
    acknowledgeStale: () => void;

    // Generation status
    canGenerate: boolean;
    generationBlockReason: string | null;
}

const ContentContext = createContext<ContentContextValue | undefined>(undefined);

// =============================================================================
// Helpers
// =============================================================================

const STALE_ACK_KEY = "l2_stale_acknowledged_date";

function getToday(): string {
    return new Date().toISOString().split('T')[0];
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
    const shouldQuery = !!user && isAuthenticated;
    const allItems = useQuery(api.digest.list, shouldQuery ? { filter: "all" } : "skip");
    const generationStatus = useQuery(
        api.digest.generationStatus,
        shouldQuery ? {
            maxUnreadBeforeBlock: FEED_CONFIG.maxUnreadBeforeBlock,
            maxDailyItems: FEED_CONFIG.maxDailyItems,
        } : "skip",
    );

    // State
    const [staleAcknowledged, setStaleAcknowledged] = useState(isStaleAcknowledgedToday);

    // Computed: hasStale is false if already acknowledged today
    const items = (allItems ?? []).map(contentItemFromDoc);
    const unreadCount = generationStatus?.unreadCount ?? 0;
    const hasStale = !!generationStatus?.hasStale && !staleAcknowledged;
    const isLoading = user ? convexAuthLoading || allItems === undefined || generationStatus === undefined : false;
    const canGenerate = generationStatus?.shouldGenerate ?? false;
    const generationBlockReason = generationStatus?.shouldGenerate ? null : generationStatus?.reason ?? null;

    // Acknowledge stale content (dismiss prompt)
    const acknowledgeStale = useCallback(() => {
        setStaleAcknowledgedToday();
        setStaleAcknowledged(true);
    }, []);

    const refreshUnreadCount = useCallback(async () => { }, []);
    const refreshItems = useCallback(async () => { }, []);

    const value: ContentContextValue = {
        items,
        unreadCount,
        hasStale,
        isLoading,
        isGenerating: false,
        refreshItems,
        refreshUnreadCount,
        acknowledgeStale,
        canGenerate,
        generationBlockReason,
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
