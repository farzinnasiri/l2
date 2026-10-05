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
    return useQuery(
        api.domains.coaching.chat_home_interface.get,
        user && args ? args : "skip",
    );
}
