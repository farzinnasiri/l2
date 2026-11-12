"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";

export type DashboardData = FunctionReturnType<typeof api.domains.coaching.chat_home_interface.get>;
export type LearningPlanOverview = DashboardData["learningPlan"];

export function initials(name?: string | null, email?: string | null) {
    const source = name || email || "L2";
    return source
        .split(/[\s@._-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join("") || "L2";
}

export function firstName(name?: string | null) {
    if (!name || name.includes("@")) return null;
    return name.split(/[\s._-]+/).filter(Boolean)[0] || null;
}

function dashboardTimeContext() {
    const now = new Date();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const date = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return {
        timeZone,
        localDate: `${date.year}-${date.month}-${date.day}`,
        timezoneOffsetMinutes: now.getTimezoneOffset(),
        now: Math.floor(now.getTime() / 3_600_000) * 3_600_000,
    };
}

const SUMMARY_CACHE_PREFIX = "l2.home-summary";

type CachedSummary = { localDate: string; data: DashboardData };

function readCachedSummary(key: string | null, localDate: string): DashboardData | undefined {
    if (!key || typeof window === "undefined") return undefined;
    try {
        const raw = window.localStorage.getItem(key);
        if (!raw) return undefined;
        const cached = JSON.parse(raw) as CachedSummary;
        // Never show yesterday's plan as today's.
        return cached.localDate === localDate ? cached.data : undefined;
    } catch {
        return undefined;
    }
}

function writeCachedSummary(key: string, localDate: string, data: DashboardData) {
    try {
        window.localStorage.setItem(key, JSON.stringify({ localDate, data } satisfies CachedSummary));
    } catch {
        // Storage can be full or unavailable; the live query still works.
    }
}

/**
 * The Home summary query is expensive (it counts every Term), so a cold
 * load can take seconds. Today's last result is kept per learner and
 * profile and shown immediately, while the live query refreshes it; when the
 * query's arguments change (the hourly tick), the previous result stays on
 * screen instead of blanking the header.
 */
export function useDashboardData() {
    const { user } = useAuth();
    const { learningProfileId } = useLanguage();
    const [timeContext, setTimeContext] = useState(dashboardTimeContext);
    useEffect(() => {
        const refresh = () => {
            const next = dashboardTimeContext();
            setTimeContext(previous => previous.localDate === next.localDate && previous.now === next.now && previous.timeZone === next.timeZone ? previous : next);
        };
        const timer = setInterval(refresh, 60_000);
        document.addEventListener("visibilitychange", refresh);
        return () => { clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
    }, []);
    const args = useMemo(
        () => learningProfileId ? { learningProfileId, ...timeContext } : null,
        [learningProfileId, timeContext],
    );
    const live = useQuery(
        api.domains.coaching.chat_home_interface.get,
        user && args ? args : "skip",
    );
    const cacheKey = user && learningProfileId ? `${SUMMARY_CACHE_PREFIX}:${user.uid}:${learningProfileId}` : null;
    const [held, setHeld] = useState<{ key: string; localDate: string; data: DashboardData } | null>(null);

    useEffect(() => {
        if (!live || !cacheKey) return;
        setHeld({ key: cacheKey, localDate: timeContext.localDate, data: live });
        writeCachedSummary(cacheKey, timeContext.localDate, live);
    }, [cacheKey, live, timeContext.localDate]);

    const cached = useMemo(
        () => readCachedSummary(cacheKey, timeContext.localDate),
        [cacheKey, timeContext.localDate],
    );

    if (live) return live;
    if (held && held.key === cacheKey && held.localDate === timeContext.localDate) return held.data;
    return cached;
}
