"use node";

import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction } from "../../_generated/server";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { locateSceneDetails } from "./prompts/photo.prompt";

export const identify = internalAction({
  args: { id: v.id("sceneDescriptionSessions"), imageStorageId: v.id("_storage") },
  handler: async (ctx, args): Promise<void> => {
    const source = await ctx.runQuery(internal.domains.scene_description.photo_interface.photoContext, args);
    if (!source) return;
    const event = createConvexWideEvent("scene_description_photo_details")
      .setUser(String(source.actorId)).set("scene.id", String(args.id)).startTiming("total");
    try {
      const image = await ctx.storage.get(args.imageStorageId);
      if (!image || !image.type.startsWith("image/")) throw new Error("Missing scene image");
      const details = await withL2AiTrace(ctx, {
        actorId: String(source.actorId),
        sessionId: String(args.id),
        feature: "scene_description_photo_details",
      }, async trace => {
        event.set("ai.trace_id", trace.traceId);
        return locateSceneDetails(image, source.language, source.accessPlanKey);
      });
      await ctx.runMutation(internal.domains.scene_description.photo_interface.saveDetails, { ...args, details });
      event.set("scene.detail_count", details.length).success();
    } catch {
      event.failure("Picture details unavailable");
      await ctx.runMutation(internal.domains.scene_description.photo_interface.saveDetails, { ...args, details: [] });
    }
    await scheduleWideEvent(ctx, event.endTiming("total"));
  },
});
