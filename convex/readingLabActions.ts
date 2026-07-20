"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import {
  readingLabDifficultyValidator,
  readingLabFormatValidator,
  readingLabLengthValidator,
  readingLabTopicSourceValidator,
} from "./validators";
import { generateReadingLabContent } from "./platform/ai/reading_lab";
import type { Doc, Id } from "./_generated/dataModel";
import { boundedText } from "./platform/ai/access";
import { createConvexWideEvent, scheduleWideEvent } from "./platform/observability/wide_events";
import { withL2AiTrace } from "./platform/observability/ai_telemetry";
import { LANGUAGES } from "../src/domains/learning-profile/languages";

type GenerateReadingLabResult = Doc<"readingLabPieces"> | null;

export const generate = action({
  args: {
    sessionId: v.id("chatSessions"),
    format: readingLabFormatValidator,
    topic: v.string(),
    topicSource: readingLabTopicSourceValidator,
    domainId: v.optional(v.string()),
    length: readingLabLengthValidator,
    difficulty: readingLabDifficultyValidator,
    masteryMissionId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
  },
  handler: async (ctx, args): Promise<GenerateReadingLabResult> => {
    const learningProfile = await ctx.runQuery(internal.chat.getSessionLearningProfile, {
      sessionId: args.sessionId,
    });
    const reservation = await ctx.runMutation(internal.coachAccess.reserve, {
      learningProfileId: learningProfile._id,
      capability: "reading_lab_start",
      accessKey: `reading-lab:${args.sessionId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const event = createConvexWideEvent("reading_lab_generate")
      .setUser(String(profile._id), { proficiency: profile.proficiency })
      .set("request.language", language)
      .set("request.format", args.format)
      .set("request.length", args.length)
      .startTiming("total");
    let pendingSession: Doc<"readingLabPieces"> | null = null;
    try {
      const topic = boundedText(args.topic, "Topic", 500);
      const vocabularySeeds: string[] = await ctx.runQuery(internal.readingLabSeeds.selectSeeds, {
        learningProfileId: learningProfile._id,
        length: args.length,
        difficulty: args.difficulty,
        seed: `${args.sessionId}:${Date.now()}`,
      });
      const request = {
        format: args.format,
        topic,
        topicSource: args.topicSource,
        length: args.length,
        difficulty: args.difficulty,
        language,
        vocabularySeeds,
      };
      const requestWithDomain = args.domainId ? { ...request, domainId: args.domainId } : request;
      const pendingResult = await ctx.runMutation(internal.readingLab.createPending, {
        sessionId: args.sessionId,
        request: requestWithDomain,
        masteryMissionId: args.masteryMissionId,
        clientRequestId: args.clientRequestId,
        appointmentOccurrenceId: reservation.appointmentId,
        accessLeaseExpiresAt: reservation.leaseExpiresAt,
        retryIncomplete: reservation.acquired,
      });
      pendingSession = pendingResult.session as Doc<"readingLabPieces"> | null;
      if (!pendingSession) throw new Error("Failed to create reading.");
      if (!pendingResult.created) {
        if (pendingSession.status === "ready") {
          await ctx.runMutation(internal.coachAccess.settleByAccessKey, {
            accessKey: `reading-lab:${args.sessionId}:${args.clientRequestId}`,
          });
        }
        return pendingSession;
      }
      const activeSession = pendingSession;
      const generated = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "reading_lab_generation",
        sessionId: String(args.sessionId),
        properties: {
          "reading.id": String(activeSession._id),
          "reading.format": args.format,
          "reading.length": args.length,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateReadingLabContent(
          profile,
          requestWithDomain,
          async (status, scenario) => {
            await ctx.runMutation(internal.readingLab.updateProgress, {
              id: activeSession._id as Id<"readingLabPieces">,
              status,
              scenario,
            });
          },
        );
      });

      const completed = await ctx.runMutation(internal.readingLab.complete, {
        id: activeSession._id as Id<"readingLabPieces">,
        title: generated.title,
        topic: generated.topic,
        hook: generated.hook,
        paragraphs: generated.paragraphs,
        coachPrompt: generated.coachPrompt,
        scenario: generated.scenario,
        coachAccessClaimId: reservation.claimId,
      }) as GenerateReadingLabResult;
      event.endTiming("total").set("reading.id", String(activeSession._id)).success();
      await ctx.runMutation(internal.coachAccess.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      if (pendingSession) {
        await ctx.runMutation(internal.readingLab.fail, {
          id: pendingSession._id as Id<"readingLabPieces">,
          error: error instanceof Error ? error.message : "Reading generation failed.",
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await ctx.runMutation(internal.coachAccess.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
