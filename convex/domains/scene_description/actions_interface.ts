"use node";

import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  sceneDescriptionComplexityValidator,
  sceneDescriptionDifficultyValidator,
} from "../../schemaValidators";
import { boundedText } from "../../platform/ai/access";
import { generateSceneImage } from "../../platform/ai/image_generation";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";
import { SCENE_DESCRIPTION_STYLES } from "../../../src/domains/scene-description/model";
import { enforceSceneImagePrompt, planSceneDescription } from "./prompts/scene.prompt";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function stableHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function selectedStyle(seed: string) {
  return (SCENE_DESCRIPTION_STYLES[stableHash(seed) % SCENE_DESCRIPTION_STYLES.length]
    ?? SCENE_DESCRIPTION_STYLES[0]).id;
}

const generate = action({
  args: {
    coachSessionId: v.id("coachSessions"),
    topic: v.optional(v.string()),
    difficulty: sceneDescriptionDifficultyValidator,
    complexity: sceneDescriptionComplexityValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
  },
  handler: async (ctx, args): Promise<Doc<"sceneDescriptionSessions"> | null> => {
    const launchContext = await ctx.runQuery(internal.domains.coaching.interface.getLaunchContext, {
      coachSessionId: args.coachSessionId,
    });
    const learningProfile = await ctx.runQuery(
      internal.domains.coaching.general_conversations_interface.getLearningProfile,
      { generalConversationId: launchContext.generalConversationId },
    );
    const topic = args.topic?.trim()
      ? boundedText(args.topic, "Scene topic", 500)
      : undefined;
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability: "scene_description_start",
      accessKey: `scene-description:${launchContext.generalConversationId}:${args.clientRequestId}`,
      coachSessionId: args.coachSessionId,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const style = selectedStyle([
      args.clientRequestId,
      topic ?? "profile-surprise",
      args.difficulty,
      args.complexity,
      String(learningProfile._id),
    ].join(":"));
    const event = createConvexWideEvent("scene_description_generate")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("scene.difficulty", args.difficulty)
      .set("scene.complexity", args.complexity)
      .set("scene.style", style)
      .set("scene.topic_supplied", Boolean(topic))
      .startTiming("total");
    let pending: Doc<"sceneDescriptionSessions"> | null = null;
    let storedImageId: Id<"_storage"> | null = null;
    let resultPersisted = false;

    try {
      const pendingResult = await ctx.runMutation(
        internal.domains.scene_description.interface.createPending,
        {
          coachSessionId: args.coachSessionId,
          clientRequestId: args.clientRequestId,
          learningActivityId: args.learningActivityId,
          request: {
            ...(topic ? { topic } : {}),
            difficulty: args.difficulty,
            complexity: args.complexity,
            language,
          },
          style,
          appointmentOccurrenceId: reservation.appointmentId,
          accessLeaseExpiresAt: reservation.leaseExpiresAt,
          retryIncomplete: reservation.acquired,
        },
      );
      pending = pendingResult.session as Doc<"sceneDescriptionSessions"> | null;
      if (!pending) throw new Error("Could not create the Scene Description Session.");
      if (!pendingResult.created) {
        if (pending.status === "ready") {
          await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
            accessKey: `scene-description:${launchContext.generalConversationId}:${args.clientRequestId}`,
          });
        }
        return pending;
      }
      const activeSession = pending;

      const generated = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "scene_description_generation",
        sessionId: String(activeSession._id),
        correlationId: args.clientRequestId,
        properties: {
          "scene.difficulty": args.difficulty,
          "scene.complexity": args.complexity,
          "scene.style": style,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        await ctx.runMutation(internal.domains.scene_description.interface.updateStatus, {
          id: activeSession._id,
          status: "planning",
        });
        const proposedPlan = await planSceneDescription(profile, {
          topic,
          difficulty: args.difficulty,
          complexity: args.complexity,
          style,
          language,
        });
        const plan = {
          ...proposedPlan,
          imagePrompt: enforceSceneImagePrompt(proposedPlan.imagePrompt, style),
        };
        await ctx.runMutation(internal.domains.scene_description.interface.updateStatus, {
          id: activeSession._id,
          status: "generating",
        });
        const image = await generateSceneImage(plan.imagePrompt, profile.accessPlanKey);
        return { plan, image };
      });

      const bytes = Uint8Array.from(Buffer.from(generated.image.base64, "base64"));
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
        throw new ConvexError("Generated image size is invalid.");
      }
      storedImageId = await ctx.storage.store(new Blob([bytes], { type: generated.image.mediaType }));
      const completed = await ctx.runMutation(internal.domains.scene_description.interface.complete, {
        id: activeSession._id,
        plan: generated.plan,
        imageStorageId: storedImageId,
        imageMediaType: generated.image.mediaType,
        imageModel: generated.image.model,
        coachAccessClaimId: reservation.claimId,
      }) as Doc<"sceneDescriptionSessions"> | null;
      resultPersisted = true;

      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      event
        .endTiming("total")
        .set("scene.id", String(activeSession._id))
        .set("scene.image_bytes", bytes.byteLength)
        .set("scene.image_model", generated.image.model)
        .success();
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      if (!resultPersisted) {
        if (storedImageId) await ctx.storage.delete(storedImageId);
        if (pending) {
          await ctx.runMutation(internal.domains.scene_description.interface.fail, {
            id: pending._id,
            error: error instanceof Error ? error.message : "Scene generation failed.",
          });
        }
        await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      } else {
        await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
          accessKey: `scene-description:${launchContext.generalConversationId}:${args.clientRequestId}`,
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export { generate };
