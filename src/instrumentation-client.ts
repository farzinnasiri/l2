import { initializePostHog } from "@/lib/posthog";

try {
    initializePostHog();
} catch {
    // Observability must never prevent the application from starting.
}
