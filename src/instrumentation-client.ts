import { initializePostHog } from "@/platform/observability/posthog";

try {
    initializePostHog();
} catch {
    // Observability must never prevent the application from starting.
}
