import { internal } from "../../_generated/api";
import type { ActionCtx, MutationCtx } from "../../_generated/server";
import { env } from "../../_generated/server";
import { WideEventBuilder } from "../../../src/platform/observability/wide-events/builder";
import type { WideEventType } from "../../../src/platform/observability/wide-events/types";
import { safeWideEventProperties } from "../../../src/platform/observability/wide-events/privacy";

type EventContext = ActionCtx | MutationCtx;
type EventProperty = string | number | boolean | string[];

function environment(): "development" | "production" {
  return env.OBSERVABILITY_ENVIRONMENT === "production" ? "production" : "development";
}

export function createConvexWideEvent(eventType: WideEventType) {
  return new WideEventBuilder(eventType, "l2-convex", "0.1.0", environment(), []);
}

export async function scheduleWideEvent(ctx: EventContext, event: WideEventBuilder) {
  const payload = safeWideEventProperties(event.build());
  try {
    await ctx.scheduler.runAfter(0, internal.platform.observability.interface.emit, { event: payload });
  } catch (error) {
    console.warn("Wide event scheduling failed", {
      eventType: payload["event.type"],
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  }
}

export async function emitSuccess(
  ctx: EventContext,
  eventType: WideEventType,
  userId: string,
  properties: Record<string, EventProperty> = {},
) {
  const event = createConvexWideEvent(eventType).setUser(userId);
  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  await scheduleWideEvent(ctx, event.success());
}

export async function emitFailure(
  ctx: EventContext,
  eventType: WideEventType,
  userId: string,
  code: string,
  properties: Record<string, EventProperty> = {},
) {
  const event = createConvexWideEvent(eventType).setUser(userId);
  for (const [key, value] of Object.entries(properties)) event.set(key, value);
  await scheduleWideEvent(ctx, event.failure(code, code.toLowerCase().replaceAll("_", "-")));
}
