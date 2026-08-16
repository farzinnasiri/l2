"use node";

import { ConvexError, v } from "convex/values";
import { action, type ActionCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  sceneDescriptionComplexityValidator,
  sceneDescriptionDifficultyValidator,
} from "../../schemaValidators";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { generateSceneImage } from "../../platform/ai/image_generation";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";
import { SCENE_DESCRIPTION_STYLES } from "../../../src/domains/scene-description/model";
import { buildStableCoachContext } from "../../../src/domains/coaching/prompts/stack";
import { enforceSceneImagePrompt, planSceneDescription } from "./prompts/scene.prompt";
import { generateSceneDescriptionReview } from "./prompts/review.prompt";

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

async function generateReviewForSession(
  ctx: ActionCtx,
  sceneDescriptionSessionId: Id<"sceneDescriptionSessions">,
) {
  const runtime = await ctx.runQuery(
    internal.domains.scene_description.interface.getReviewContext,
    { id: sceneDescriptionSessionId },
  ) as {
    session: Doc<"sceneDescriptionSessions">;
    messages: Doc<"chatMessages">[];
  };
  if (!runtime.session.plan) throw new ConvexError("Generated Scene is missing its plan");
  const profile = await requireAiAccess(
    ctx,
    "scene_description_review",
    50,
    runtime.session.learningProfileId,
  );
  const transcript = runtime.messages.map((message) => {
    if (message.role === "assistant") return `[L2] ${message.content}`;
    return message.quickAction
      ? `[learner quick action: ${message.quickAction}] ${message.content}`
      : `[learner] ${message.content}`;
  }).join("\n");
  const generated = await generateSceneDescriptionReview({
    promptFoundation: buildStableCoachContext(profile, runtime.session.request.language),
    learningLanguageName: runtime.session.request.language,
    sceneTitle: runtime.session.plan.title,
    sceneSummary: runtime.session.plan.sceneSummary,
    transcript,
    accessPlanKey: profile.accessPlanKey,
  });
  const criterionOrder = ["observation", "connection", "expression"] as const;
  const criteria = criterionOrder.map((id) => {
    const criterion = generated.criteria.find((candidate) => candidate.id === id);
    if (!criterion) throw new Error(`Scene review is missing criterion: ${id}`);
    return {
      ...criterion,
      label: id === "observation"
        ? "What did you notice?"
        : id === "connection"
          ? "How did you connect the scene?"
          : "How did you express it?",
      rationale: boundedText(criterion.rationale, "Review rationale", 500),
      rationaleTranslation: boundedText(criterion.rationaleTranslation, "Review rationale translation", 600),
      evidence: boundedText(criterion.evidence, "Review evidence", 300),
    };
  });
  const score = Math.round(
    (criteria.reduce((sum, criterion) => sum + criterion.score, 0) / criteria.length) * 10,
  ) / 10;
  const review = {
    summary: boundedText(generated.summary, "Review summary", 300),
    summaryTranslation: boundedText(generated.summaryTranslation, "Review summary translation", 400),
    score,
    criteria,
    nextStep: boundedText(generated.nextStep, "Review next step", 400),
    nextStepTranslation: boundedText(generated.nextStepTranslation, "Review next step translation", 500),
    termCandidates: generated.termCandidates.map((candidate) => ({
      term: boundedText(candidate.term, "Review term", 120),
      meaning: boundedText(candidate.meaning, "Review term meaning", 240),
      ...(candidate.contextPhrase?.trim()
        ? { contextPhrase: boundedText(candidate.contextPhrase, "Review term context", 300) }
        : {}),
    })),
  };
  return await ctx.runMutation(internal.domains.scene_description.interface.finalizeReview, {
    id: sceneDescriptionSessionId,
    review,
  }) as Doc<"sceneDescriptionSessions"> | null;
}

const generateReview = action({
  args: { sceneDescriptionSessionId: v.id("sceneDescriptionSessions") },
  handler: async (ctx, args): Promise<Doc<"sceneDescriptionSessions"> | null> => {
    const claim = await ctx.runMutation(internal.domains.scene_description.interface.beginReview, {
      id: args.sceneDescriptionSessionId,
    });
    if (!claim.shouldGenerate) return claim.session;
    const event = createConvexWideEvent("scene_description_review_generate")
      .set("scene.id", String(args.sceneDescriptionSessionId))
      .startTiming("total");
    try {
      const result = await withL2AiTrace({
        actorId: String(claim.session?.learningProfileId ?? "unknown"),
        feature: "scene_description_review",
        sessionId: String(args.sceneDescriptionSessionId),
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateReviewForSession(ctx, args.sceneDescriptionSessionId);
      });
      event
        .set("review.score", result?.review?.score ?? 0)
        .set("review.term_count", result?.review?.termCandidates.length ?? 0)
        .endTiming("total")
        .success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      await ctx.runMutation(internal.domains.scene_description.interface.failReview, {
        id: args.sceneDescriptionSessionId,
        error: error instanceof Error ? error.message : "Review generation failed.",
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export { generate, generateReview };
