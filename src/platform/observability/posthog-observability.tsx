"use client";

import { useEffect, useRef } from "react";
import { useUser } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { isPostHogConfigured, posthog } from "@/platform/observability/posthog";
import { ConsoleSink, createWideEvent, initWideEvents } from "@/platform/observability/wide-events";
import { PostHogSink } from "@/platform/observability/wide-events/sinks/posthog-sink";

function routePattern(pathname: string): string {
    if (pathname.startsWith("/term/")) return "/term/[id]";
    return pathname;
}

export function PostHogObservability() {
    const pathname = usePathname();
    const { isLoaded, user } = useUser();
    const profile = useQuery(api.users.getCurrentProfile, user ? {} : "skip");
    const learningProfile = useQuery(api.learningProfiles.getActive, user ? {} : "skip");
    const previousUserId = useRef<string | null | undefined>(undefined);

    useEffect(() => {
        const sinks = isPostHogConfigured ? [new PostHogSink()] : [];
        if (process.env.NODE_ENV === "development") sinks.push(new ConsoleSink());
        initWideEvents({ sinks });
    }, []);

    useEffect(() => {
        if (!isLoaded || !isPostHogConfigured || (user && (profile === undefined || learningProfile === undefined))) return;

        if (user && profile) {
            const userId = String(profile._id);
            posthog.identify(userId, {
                "user.auth_method": "clerk",
                "user.target_language": learningProfile?.learningLanguage,
                "user.proficiency": learningProfile?.proficiencyLevel,
                "user.persona": learningProfile?.coachStyle,
            });
            previousUserId.current = userId;
        } else if (previousUserId.current) {
            posthog.reset();
            previousUserId.current = null;
        }
    }, [isLoaded, learningProfile, profile, user]);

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
        if (!isLoaded || (user && (profile === undefined || learningProfile === undefined))) return;

        const route = routePattern(pathname);
        const event = createWideEvent("route_view")
            .set("event.kind", "navigation")
            .set("http.request.method", "GET")
            .set("http.response.status_code", 200)
            .set("http.route", route)
            .set("url.path", pathname);

        if (profile && learningProfile) {
            event.setUser(String(profile._id), {
                proficiencyLevel: learningProfile.proficiencyLevel,
                coachStyle: learningProfile.coachStyle,
                interestAreas: learningProfile.interestAreas,
                learningLanguage: learningProfile.learningLanguage,
            }).set("user.auth_method", "clerk");
        }
        event.success().emit();
    }, [isLoaded, learningProfile, pathname, profile, user]);

    return null;
}
