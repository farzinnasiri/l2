import posthog from "posthog-js";

const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

export const isPostHogConfigured = Boolean(projectToken && host);

export function initializePostHog(): void {
    if (!isPostHogConfigured || posthog.__loaded) return;

    posthog.init(projectToken!, {
        api_host: host,
        defaults: "2026-05-30",
        autocapture: false,
        capture_dead_clicks: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        person_profiles: "identified_only",
        loaded: (client) => {
            client.capture("client_wide_event", {
                "event.type": "application_load",
                "event.id": crypto.randomUUID(),
                "event.timestamp": new Date().toISOString(),
                "event.kind": "application_lifecycle",
                "main": true,
                "sample_rate": 1,
                "service.name": "l2",
                "service.environment": process.env.NODE_ENV === "development" ? "development" : "production",
                "service.version": "0.1.0",
                "http.request.method": "GET",
                "http.response.status_code": 200,
                "http.route": window.location.pathname,
                "url.path": window.location.pathname,
                "duration_ms": Math.round(performance.now()),
                "success": true,
                "error": false,
            });
        },
    });
}

export { posthog };
