"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { isPostHogConfigured, posthog } from "@/lib/posthog";
import { ConsoleSink, createWideEvent, initWideEvents } from "@/lib/wide-events";
import { PostHogSink } from "@/lib/wide-events/sinks/posthog-sink";

function routePattern(pathname: string): string {
    if (pathname.startsWith("/term/")) return "/term/[id]";
    return pathname;
}

export function PostHogObservability() {
    const pathname = usePathname();
    const { isLoaded, user } = useUser();
    const profile = useQuery(api.users.getCurrentProfile, user ? {} : "skip");
    const previousUserId = useRef<string | null | undefined>(undefined);

    useEffect(() => {
        const sinks = isPostHogConfigured ? [new PostHogSink()] : [];
        if (process.env.NODE_ENV === "development") sinks.push(new ConsoleSink());
        initWideEvents({ sinks });
    }, []);

    useEffect(() => {
        if (!isLoaded || !isPostHogConfigured || (user && profile === undefined)) return;

        if (user && profile) {
            const userId = String(profile._id);
            posthog.identify(userId, {
                "user.auth_method": "clerk",
                "user.target_language": profile.targetLanguage,
                "user.proficiency": profile.proficiency,
                "user.persona": profile.persona,
            });
            previousUserId.current = userId;
        } else if (previousUserId.current) {
            posthog.reset();
            previousUserId.current = null;
        }
    }, [isLoaded, profile, user]);

    useEffect(() => {
        const captureError = (error: unknown, slug: string) => {
            createWideEvent("client_error")
                .set("http.route", routePattern(pathname))
                .failure(error instanceof Error ? error : String(error), slug)
                .emit();
        };
        const onError = (event: ErrorEvent) => captureError(event.error ?? event.message, "browser-window-error");
        const onUnhandledRejection = (event: PromiseRejectionEvent) => {
            captureError(event.reason, "browser-unhandled-rejection");
        };

        window.addEventListener("error", onError);
        window.addEventListener("unhandledrejection", onUnhandledRejection);
        return () => {
            window.removeEventListener("error", onError);
            window.removeEventListener("unhandledrejection", onUnhandledRejection);
        };
    }, [pathname]);

    useEffect(() => {
        if (!isLoaded || (user && profile === undefined)) return;

        const route = routePattern(pathname);
        const event = createWideEvent("route_view")
            .set("event.kind", "navigation")
            .set("http.request.method", "GET")
            .set("http.response.status_code", 200)
            .set("http.route", route)
            .set("url.path", pathname);

        if (profile) {
            event.setUser(String(profile._id), {
                proficiency: profile.proficiency,
                persona: profile.persona,
                domains: profile.domains,
                targetLanguage: profile.targetLanguage,
            }).set("user.auth_method", "clerk");
        }
        event.success().emit();
    }, [isLoaded, pathname, profile, user]);

    return null;
}
