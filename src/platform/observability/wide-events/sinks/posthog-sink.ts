import { isPostHogConfigured, posthog } from "@/platform/observability/posthog";
import { WideEvent, WideEventSink } from "../types";
import { safeWideEventProperties } from "../privacy";

export class PostHogSink implements WideEventSink {
    send(event: WideEvent): void {
        if (!isPostHogConfigured) return;

        posthog.capture("client_wide_event", safeWideEventProperties(event));
    }
}
