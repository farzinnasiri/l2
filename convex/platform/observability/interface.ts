import { v } from "convex/values";
import { env, internalAction } from "../../_generated/server";
import { safeWideEventProperties } from "../../../src/platform/observability/wide-events/privacy";

const wideEventValue = v.union(
  v.string(),
  v.number(),
  v.boolean(),
  v.array(v.string()),
);

function captureUrl(host: string) {
  return `${host.replace(/\/$/, "")}/i/v0/e/`;
}

const emit = internalAction({
  args: {
    event: v.record(v.string(), wideEventValue),
  },
  handler: async (_ctx, args) => {
    if (!env.POSTHOG_PROJECT_TOKEN || !env.POSTHOG_HOST) return null;

    const properties = safeWideEventProperties(args.event as Parameters<typeof safeWideEventProperties>[0]);
    const distinctId = properties["user.id"] ?? properties["event.id"];

    try {
      const response = await fetch(captureUrl(env.POSTHOG_HOST), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: env.POSTHOG_PROJECT_TOKEN,
          event: "server_wide_event",
          properties: {
            distinct_id: String(distinctId),
            ...properties,
          },
        }),
      });

      if (!response.ok) {
        console.warn("Observability delivery failed", {
          status: response.status,
          eventType: properties["event.type"],
        });
      }
    } catch (error) {
      console.warn("Observability delivery failed", {
        errorType: error instanceof Error ? error.name : "UnknownError",
        eventType: properties["event.type"],
      });
    }

    return null;
  },
});

export {
  emit,
};
