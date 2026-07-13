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
import { generateReadingLabPiece } from "../src/lib/reading-lab-generation";
import type { Doc, Id } from "./_generated/dataModel";
import type { UserProfile } from "../src/types/user";
import { boundedText, requireAiAccess } from "./lib/aiAccess";
import { createConvexWideEvent, scheduleWideEvent } from "./lib/observability";
import { withL2AiTrace } from "./lib/aiTelemetry";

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
    language: v.string(),
    masteryMissionId: v.optional(v.id("masteryMissions")),
  },
  handler: async (ctx, args): Promise<GenerateReadingLabResult> => {
    const profile = await requireAiAccess(ctx, "reading_generation", 30);
    const topic = boundedText(args.topic, "Topic", 500);
    const event = createConvexWideEvent("reading_lab_generate")
      .setUser(String(profile._id), { proficiency: profile.proficiency })
      .set("request.language", args.language)
      .set("request.format", args.format)
      .set("request.length", args.length)
      .startTiming("total");

    const vocabularySeeds: string[] = await ctx.runQuery(internal.readingLabSeeds.selectSeeds, {
      userId: profile._id,
      language: profile.targetLanguage ?? "it",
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
      language: args.language,
      vocabularySeeds,
    };
    const requestWithDomain = args.domainId ? { ...request, domainId: args.domainId } : request;

    const pending = await ctx.runMutation(internal.readingLab.createPending, {
      sessionId: args.sessionId,
      request: requestWithDomain,
      masteryMissionId: args.masteryMissionId,
    }) as Doc<"readingLabPieces"> | null;
    if (!pending) throw new Error("Failed to create reading.");

    try {
      const generated = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "reading_lab_generation",
        sessionId: String(args.sessionId),
        properties: {
          "reading.id": String(pending._id),
          "reading.format": args.format,
          "reading.length": args.length,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        return await generateReadingLabPiece(
          profile as UserProfile,
          requestWithDomain,
          async (status, scenario) => {
            await ctx.runMutation(internal.readingLab.updateProgress, {
              id: pending._id as Id<"readingLabPieces">,
              status,
              scenario,
            });
          },
        );
      });

      const completed = await ctx.runMutation(internal.readingLab.complete, {
        id: pending._id as Id<"readingLabPieces">,
        title: generated.title,
        topic: generated.topic,
        hook: generated.hook,
        paragraphs: generated.paragraphs,
        coachPrompt: generated.coachPrompt,
        scenario: generated.scenario,
      }) as GenerateReadingLabResult;
      event.endTiming("total").set("reading.id", String(pending._id)).success();
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      await ctx.runMutation(internal.readingLab.fail, {
        id: pending._id as Id<"readingLabPieces">,
        error: error instanceof Error ? error.message : "Reading generation failed.",
      });
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});
