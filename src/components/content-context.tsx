"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { useAuth } from "@/components/auth-context";
import {
    getDigestItems,
    getUnreadCount,
    checkShouldGenerate,
    hasStaleContent,
} from "@/lib/content-service";
import { ContentItem } from "@/types/content";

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

    // State
    const [items, setItems] = useState<ContentItem[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [hasStaleRaw, setHasStaleRaw] = useState(false);
    const [staleAcknowledged, setStaleAcknowledged] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [canGenerate, setCanGenerate] = useState(false);
    const [generationBlockReason, setGenerationBlockReason] = useState<string | null>(null);

    // Initialize staleAcknowledged from localStorage on mount
    useEffect(() => {
        setStaleAcknowledged(isStaleAcknowledgedToday());
    }, []);

    // Computed: hasStale is false if already acknowledged today
    const hasStale = hasStaleRaw && !staleAcknowledged;

    // Acknowledge stale content (dismiss prompt)
    const acknowledgeStale = useCallback(() => {
        setStaleAcknowledgedToday();
        setStaleAcknowledged(true);
    }, []);

    // Refresh unread count (for badge)
    const refreshUnreadCount = useCallback(async () => {
        if (!user?.uid) return;

        try {
            const count = await getUnreadCount(user.uid);
            setUnreadCount(count);

            const stale = await hasStaleContent(user.uid);
            setHasStaleRaw(stale);
        } catch (error) {
            console.error("Failed to refresh unread count:", error);
        }
    }, [user?.uid]);

    // Refresh all items
    const refreshItems = useCallback(async () => {
        if (!user?.uid) return;

        setIsLoading(true);
        try {
            const [allItems, check] = await Promise.all([
                getDigestItems(user.uid, 'all'),
                checkShouldGenerate(user.uid),
            ]);

            setItems(allItems);
            setCanGenerate(check.shouldGenerate);
            setGenerationBlockReason(check.shouldGenerate ? null : check.reason);
            setHasStaleRaw(check.hasStale);

            // Also update unread count
            const unread = allItems.filter(
                item => item.status === 'unread' || item.status === 'in_progress'
            ).length;
            setUnreadCount(unread);
        } catch (error) {
            console.error("Failed to refresh items:", error);
        } finally {
            setIsLoading(false);
        }
    }, [user?.uid]);

    // Initial load
    useEffect(() => {
        if (user?.uid) {
            refreshUnreadCount();
        }
    }, [user?.uid, refreshUnreadCount]);

    const value: ContentContextValue = {
        items,
        unreadCount,
        hasStale,
        isLoading,
        isGenerating,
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
