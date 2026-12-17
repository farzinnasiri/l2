"use node";

import { ConvexError, v, type Infer } from "convex/values";
import { action, internalAction, type ActionCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import {
  sceneDescriptionComplexityValidator,
  sceneDescriptionDifficultyValidator,
  sceneDescriptionLengthValidator,
  scenePlannerProfileValidator,
  sceneSayHelpValidator,
} from "../../schemaValidators";
import { boundedText, requireAiAccess } from "../../platform/ai/access";
import { generateSceneImage } from "../../platform/ai/image_generation";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { LANGUAGES } from "../../../shared/learning-profile/languages";
import {
  MAX_SCENE_FOCUS_CHARACTERS,
  SCENE_DESCRIPTION_STYLES,
  type SceneSayHelp,
} from "../../../shared/scene-description/model";
import { buildStableCoachContext } from "../coaching/prompts/stack";
import { enforceSceneImagePrompt, planSceneDescription } from "./prompts/scene.prompt";
import { withoutMarkup } from "../../platform/ai/plain_text";
import { generateSceneDescriptionReview } from "./prompts/review.prompt";
import { generateSceneLesson } from "./prompts/lesson.prompt";
import { explainCorrection, findMoreWords, findStructureExample, helpToSay } from "./prompts/help.prompt";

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
    title: v.optional(v.string()),
    topic: v.optional(v.string()),
    difficulty: sceneDescriptionDifficultyValidator,
    complexity: sceneDescriptionComplexityValidator,
    length: v.optional(sceneDescriptionLengthValidator),
    focus: v.optional(v.string()),
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
    background: v.optional(v.boolean()),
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
    const title = args.title?.trim() ? boundedText(args.title, "Scene title", 80) : undefined;
    const focus = args.focus?.trim()
      ? boundedText(args.focus, "Practice focus", MAX_SCENE_FOCUS_CHARACTERS)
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
    const { _id, proficiencyLevel, desiredLanguageSelf, interestAreas, interests, accessPlanKey } = profile;
    const planner = { _id, proficiencyLevel, desiredLanguageSelf, interestAreas, interests, accessPlanKey };
    try {
      const pending = await ctx.runMutation(internal.domains.scene_description.interface.createPending, {
        coachSessionId: args.coachSessionId,
        clientRequestId: args.clientRequestId,
        learningActivityId: args.learningActivityId,
        request: { title, topic, difficulty: args.difficulty, complexity: args.complexity, language, length: args.length, focus },
        style,
        accessLeaseExpiresAt: reservation.leaseExpiresAt,
        retryIncomplete: reservation.acquired,
        background: args.background ? { claimId: reservation.claimId, profile: planner } : undefined,
      });
      if (!pending.session) throw new Error("Could not create the Scene Description Session.");
      if (args.background || !pending.created) return pending.session;
      return await renderScene(ctx, pending.session._id, planner, undefined, reservation.claimId);
    } catch (error) {
      if (reservation.acquired) {
        await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      }
      throw error;
    }
  },
});

const draw = internalAction({
  args: { id: v.id("sceneDescriptionSessions"), generation: v.number(), profile: scenePlannerProfileValidator },
  returns: v.null(),
  handler: async (ctx, args) => {
    await renderScene(ctx, args.id, args.profile, args.generation);
    return null;
  },
});

async function renderScene(
  ctx: ActionCtx,
  id: Id<"sceneDescriptionSessions">,
  profile: Infer<typeof scenePlannerProfileValidator>,
  generation?: number,
  claimId?: Id<"coachAccessClaims">,
): Promise<Doc<"sceneDescriptionSessions"> | null> {
  const active = await ctx.runMutation(internal.domains.scene_description.interface.updateStatus, {
    id, generation, status: "planning",
  });
  if (!active) return null;
  const { request, style } = active;
  const { difficulty, complexity, focus, language } = request;
  const event = createConvexWideEvent("scene_description_generate")
    .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
    .set("scene.difficulty", difficulty)
    .set("scene.complexity", complexity)
    .set("scene.style", style)
    .set("scene.topic_supplied", Boolean(request.topic))
    .set("scene.length", request.length ?? "standard")
    .set("scene.focus_supplied", Boolean(focus))
    .set("scene.id", String(id))
    .set("scene.background", generation !== undefined)
    .startTiming("total");
  let storedImageId: Id<"_storage"> | undefined;
  let resultPersisted = false;
  try {
    const generated = await withL2AiTrace(ctx, {
      actorId: String(profile._id),
      feature: "scene_description_generation",
      sessionId: String(id),
      correlationId: active.clientRequestId,
      properties: { "scene.difficulty": difficulty, "scene.complexity": complexity, "scene.style": style },
    }, async (trace) => {
      event.set("ai.trace_id", trace.traceId);
      const proposed = await planSceneDescription(profile, { ...request, style });
      const plan = { ...proposed, title: request.title ?? proposed.title, imagePrompt: enforceSceneImagePrompt(proposed.imagePrompt, style) };
      const drawing = await ctx.runMutation(internal.domains.scene_description.interface.updateStatus, {
        id, generation, status: "generating",
      });
      if (!drawing) throw new Error("Scene is no longer waiting for a picture.");
      const preparing = generateSceneLesson(profile, { language, difficulty, scene: plan, focus }).catch(() => null);
      const image = await generateSceneImage(plan.imagePrompt, profile.accessPlanKey);
      const bytes = Uint8Array.from(Buffer.from(image.base64, "base64"));
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
        throw new ConvexError("Generated image size is invalid.");
      }
      storedImageId = await ctx.storage.store(new Blob([bytes], { type: image.mediaType }));
      const lesson = await Promise.race([preparing, Promise.resolve(null)]);
      const completed = await ctx.runMutation(internal.domains.scene_description.interface.complete, {
        id, generation, plan, lesson: lesson ?? undefined,
        imageStorageId: storedImageId,
        imageMediaType: image.mediaType,
        imageModel: image.model,
        coachAccessClaimId: active.generationClaimId ?? claimId,
      });
      resultPersisted = true;
      if (claimId) await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId });
      event
        .endTiming("total")
        .set("scene.image_bytes", bytes.byteLength)
        .set("scene.image_model", image.model)
        .set("scene.lesson_ready", Boolean(lesson))
        .success();
      if (!lesson) {
        const lateLesson = await preparing;
        if (lateLesson) {
          await ctx.runMutation(internal.domains.scene_description.interface.saveLesson, {
            id, generation, lesson: lateLesson,
          });
        }
      }
      return completed;
    });
    await scheduleWideEvent(ctx, event);
    return generated;
  } catch (error) {
    if (!resultPersisted) {
      await ctx.runMutation(internal.domains.scene_description.interface.fail, {
        id, generation, error: "Scene generation failed.",
      });
      if (storedImageId) await ctx.storage.delete(storedImageId);
    } else if (claimId) {
      await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
        accessKey: `scene-description:${active.chatSessionId}:${active.clientRequestId}`,
      });
    }
    event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
    await scheduleWideEvent(ctx, event);
    throw error;
  }
}

function sceneTranscript(messages: Doc<"chatMessages">[]) {
  return messages.map((message) => {
    if (message.role === "assistant") return `[L2] ${message.content}`;
    if (message.quickAction) return `[learner quick action: ${message.quickAction}] ${message.content}`;
    const helped = message.sceneSupport?.some((support) => support !== "words");
    return `[learner${helped ? ", with help" : ""}] ${message.content}`;
  }).join("\n");
}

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
  const transcript = sceneTranscript(runtime.messages);
  const practised = (runtime.session.teaching?.points ?? []).map(({ label, status, example }) => ({ label, status, example }));
  const generated = await generateSceneDescriptionReview({
    promptFoundation: buildStableCoachContext(profile, runtime.session.request.language),
    learningLanguageName: runtime.session.request.language,
    sceneTitle: runtime.session.plan.title,
    sceneSummary: runtime.session.plan.sceneSummary,
    practised,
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
      rationale: boundedText(withoutMarkup(criterion.rationale), "Review rationale", 500),
      rationaleTranslation: boundedText(withoutMarkup(criterion.rationaleTranslation), "Review rationale translation", 600),
      evidence: boundedText(criterion.evidence, "Review evidence", 300),
    };
  });
  const score = Math.round(
    (criteria.reduce((sum, criterion) => sum + criterion.score, 0) / criteria.length) * 10,
  ) / 10;
  const review = {
    summary: boundedText(withoutMarkup(generated.summary), "Review summary", 300),
    summaryTranslation: boundedText(withoutMarkup(generated.summaryTranslation), "Review summary translation", 400),
    score,
    criteria,
    nextStep: boundedText(withoutMarkup(generated.nextStep), "Review next step", 400),
    nextStepTranslation: boundedText(withoutMarkup(generated.nextStepTranslation), "Review next step translation", 500),
    termCandidates: generated.termCandidates.map((candidate) => ({
      term: boundedText(candidate.term, "Review term", 120),
      meaning: boundedText(withoutMarkup(candidate.meaning), "Review term meaning", 240),
      ...(candidate.contextPhrase?.trim()
        ? { contextPhrase: boundedText(candidate.contextPhrase, "Review term context", 300) }
        : {}),
    })),
    practised,
    ...(generated.retryPrompt.trim() ? { retryPrompt: boundedText(generated.retryPrompt, "Retry prompt", 500) } : {}),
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
      const result = await withL2AiTrace(ctx, {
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

const HELP_DAILY_LIMIT = 300;

type HelpContext = { session: Doc<"sceneDescriptionSessions">; messages: Doc<"chatMessages">[] };

/** Private help above the composer. None of it becomes a message or a Coach Turn. */
const help = action({
  args: {
    sceneDescriptionSessionId: v.id("sceneDescriptionSessions"),
    request: v.union(
      v.object({ kind: v.literal("lesson") }),
      v.object({ kind: v.literal("words") }),
      v.object({ kind: v.literal("example"), structureName: v.string() }),
      v.object({ kind: v.literal("why"), messageId: v.id("chatMessages") }),
      v.object({ kind: v.literal("say"), meaning: v.optional(v.string()), draft: v.optional(v.string()) }),
    ),
  },
  returns: v.union(sceneSayHelpValidator, v.null()),
  handler: async (ctx, args): Promise<SceneSayHelp | null> => {
    const { request } = args;
    const id = args.sceneDescriptionSessionId;
    const { session, messages }: HelpContext = await ctx.runQuery(internal.domains.scene_description.interface.getHelpContext, {
      id,
      messageId: request.kind === "why" ? request.messageId : undefined,
    });
    if (!session.plan) throw new ConvexError("Generated Scene is missing its plan");
    if (request.kind === "lesson" && session.lesson) return null;
    if (request.kind === "why" && session.explanations?.some((item) => item.messageId === request.messageId)) return null;
    const meaning = request.kind === "say" && request.meaning?.trim()
      ? boundedText(request.meaning, "Meaning", 500)
      : undefined;
    const profile = await requireAiAccess(ctx, "production_assistance", HELP_DAILY_LIMIT, session.learningProfileId);
    const event = createConvexWideEvent("scene_description_help")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("scene.id", String(id))
      .set("scene.help", request.kind)
      .startTiming("total");
    const scene = session.plan;
    const input = { profile, language: session.request.language, scene, transcript: sceneTranscript(messages) };
    try {
      const result = await withL2AiTrace(ctx, {
        actorId: String(profile._id),
        feature: "scene_description_help",
        sessionId: String(id),
        properties: { "scene.help": request.kind },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        switch (request.kind) {
          case "lesson": {
            const lesson = await generateSceneLesson(profile, {
              language: input.language, difficulty: session.request.difficulty, scene, focus: session.request.focus,
            });
            await ctx.runMutation(internal.domains.scene_description.interface.saveLesson, { id, lesson });
            return null;
          }
          case "words": {
            const words = await findMoreWords({ ...input, known: session.lesson?.words.map((word) => word.text) ?? [] });
            await ctx.runMutation(internal.domains.scene_description.interface.addWords, { id, words });
            return null;
          }
          case "example": {
            const structure = session.lesson?.structures.find((item) => item.name === request.structureName);
            if (!structure) throw new ConvexError("Structure not found");
            const example = await findStructureExample({ ...input, structure });
            await ctx.runMutation(internal.domains.scene_description.interface.addStructureExample, {
              id, structureName: structure.name, example,
            });
            return null;
          }
          case "why": {
            const explanation = await explainCorrection(input);
            await ctx.runMutation(internal.domains.scene_description.interface.saveExplanation, {
              id, messageId: request.messageId, explanation,
            });
            return null;
          }
          case "say":
            return await helpToSay({ ...input, meaning, draft: request.draft?.trim().slice(0, 500) || undefined });
        }
      });
      event.endTiming("total").success();
      await scheduleWideEvent(ctx, event);
      return result;
    } catch (error) {
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export { draw, generate, generateReview, help };
