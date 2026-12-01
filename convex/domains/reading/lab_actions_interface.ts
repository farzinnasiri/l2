"use node";

import { ConvexError, v } from "convex/values";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";
import {
  readingLabDifficultyValidator,
  readingLabFormatValidator,
  readingLabLengthValidator,
  readingLabTopicSourceValidator,
} from "../../schemaValidators";
import { generateReadingLabContent, type ReadingLabScenarioMeta } from "../../platform/ai/reading_lab";
import type { Doc, Id } from "../../_generated/dataModel";
import { boundedText } from "../../platform/ai/access";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { LANGUAGES } from "../../../src/domains/learning-profile/languages";

import { FEATURES } from "../../../src/constants/features";
import { getNewsEvidence, type GroundedNewsEvidence } from "./news_actions_interface";

const NEWS_REGION_BY_LANGUAGE = { it: "Italy", de: "Germany", es: "Spain", fr: "France" };

type GenerateReadingLabResult = Doc<"readingLabPieces"> | null;

function storedScenario(scenario: ReadingLabScenarioMeta | undefined) {
  if (!scenario) return undefined;
  const { interestAreaId, ...rest } = scenario;
  return { ...rest, domainId: interestAreaId };
}

const generate = action({
  args: {
    generalConversationId: v.id("chatSessions"),
    format: readingLabFormatValidator,
    topic: v.optional(v.string()),
    newsRegion: v.optional(v.string()),
    topicSource: readingLabTopicSourceValidator,
    interestAreaId: v.optional(v.string()),
    length: readingLabLengthValidator,
    difficulty: readingLabDifficultyValidator,
    learningActivityId: v.optional(v.id("masteryMissions")),
    clientRequestId: v.string(),
  },
  handler: async (ctx, args): Promise<GenerateReadingLabResult> => {
    const learningProfile = await ctx.runQuery(internal.domains.coaching.general_conversations_interface.getLearningProfile, {
      generalConversationId: args.generalConversationId,
    });
    const isNews = args.topicSource === "news";
    if (isNews && !FEATURES.READING_LAB_NEWS_ENABLED) {
      throw new ConvexError("Today's News is currently unavailable.");
    }
    const reservation = await ctx.runMutation(internal.domains.coach_access.interface.reserve, {
      learningProfileId: learningProfile._id,
      capability: "reading_lab_start",
      accessKey: `reading-lab:${args.generalConversationId}:${args.clientRequestId}`,
    });
    const profile = reservation.profile;
    const language = LANGUAGES[learningProfile.language].label;
    const event = createConvexWideEvent("reading_lab_generate")
      .setUser(String(profile._id), { proficiencyLevel: profile.proficiencyLevel })
      .set("request.language", language)
      .set("request.format", args.format)
      .set("reading.topic_source", args.topicSource)
      .set("request.length", args.length)
      .startTiming("total");
    let pendingSession: Doc<"readingLabPieces"> | null = null;
    let orientationAttemptCount = 0;
    try {
      const topic = isNews
        ? boundedText(args.topic?.trim() || "Top stories", "Topic", 100)
        : boundedText(args.topic ?? "", "Topic", 500);
      const newsRegion = isNews
        ? boundedText(args.newsRegion?.trim() || NEWS_REGION_BY_LANGUAGE[learningProfile.language], "News region", 100)
        : undefined;
      const vocabularySeeds: string[] = await ctx.runQuery(internal.domains.reading.lab_seeds_interface.selectSeeds, {
        learningProfileId: learningProfile._id,
        length: args.length,
        difficulty: args.difficulty,
        seed: `${args.generalConversationId}:${Date.now()}`,
      });
      const request = {
        format: args.format,
        topic,
        topicSource: args.topicSource,
        length: args.length,
        difficulty: args.difficulty,
        language,
        vocabularySeeds,
        newsRegion,
      };
      const storedRequest = args.interestAreaId ? { ...request, domainId: args.interestAreaId } : request;
      const pendingResult = await ctx.runMutation(internal.domains.reading.lab_interface.createPending, {
        generalConversationId: args.generalConversationId,
        request: storedRequest,
        learningActivityId: args.learningActivityId,
        clientRequestId: args.clientRequestId,
        appointmentOccurrenceId: reservation.appointmentId,
        accessLeaseExpiresAt: reservation.leaseExpiresAt,
        retryIncomplete: reservation.acquired,
      });
      pendingSession = pendingResult.session as Doc<"readingLabPieces"> | null;
      if (!pendingSession) throw new Error("Failed to create reading.");
      if (!pendingResult.created) {
        if (pendingSession.status === "ready") {
          await ctx.runMutation(internal.domains.coach_access.interface.settleByAccessKey, {
            accessKey: `reading-lab:${args.generalConversationId}:${args.clientRequestId}`,
          });
        } else if (reservation.acquired && pendingSession.status === "failed") {
          await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
        }
        return pendingSession;
      }
      const activeSession = pendingSession;
      const { domainId, ...storedInput } = activeSession.request;
      let newsEvidence: GroundedNewsEvidence | undefined;
      const generated = await withL2AiTrace({
        actorId: String(profile._id),
        feature: "reading_lab_generation",
        sessionId: String(args.generalConversationId),
        properties: {
          "reading.id": String(activeSession._id),
          "reading.format": args.format,
          "reading.length": args.length,
        },
      }, async (trace) => {
        event.set("ai.trace_id", trace.traceId);
        if (storedInput.topicSource === "news") {
          if (!storedInput.newsDate || !storedInput.newsRegion || !pendingResult.newsLocalMidnight) {
            throw new Error("The news request is missing its region or local date.");
          }
          newsEvidence = await getNewsEvidence(ctx, {
            language: storedInput.language,
            region: storedInput.newsRegion,
            topic: storedInput.topic,
            localDate: storedInput.newsDate,
          }, pendingResult.newsLocalMidnight);
          event.set("reading.news_source_count", newsEvidence.sources.length);
        }
        return await generateReadingLabContent(
          profile,
          { ...storedInput, interestAreaId: domainId, newsEvidence },
          async (status, scenario) => {
            await ctx.runMutation(internal.domains.reading.lab_interface.updateProgress, {
              id: activeSession._id as Id<"readingLabPieces">,
              status,
              scenario: storedScenario(scenario),
            });
          },
          (count) => {
            orientationAttemptCount = count;
            event.set("reading.orientation_attempt_count", count);
          },
        );
      });

      const completed = await ctx.runMutation(internal.domains.reading.lab_interface.complete, {
        id: activeSession._id as Id<"readingLabPieces">,
        title: generated.title,
        topic: generated.topic,
        hook: generated.hook,
        paragraphs: generated.paragraphs,
        orientation: generated.orientation,
        coachPrompt: generated.coachPrompt,
        scenario: storedScenario(generated.scenario)!,
        coachAccessClaimId: reservation.claimId,
        newsSources: newsEvidence?.sources,
        newsAsOfDate: newsEvidence?.asOfDate,
      }) as GenerateReadingLabResult;
      event
        .endTiming("total")
        .set("reading.id", String(activeSession._id))
        .set("reading.markdown_reconciliation_count", generated.markdownReconciliationCount)
        .set("reading.orientation_fallback_used", generated.orientationFallbackUsed)
        .set("reading.orientation_attempt_count", generated.orientationAttemptCount)
        .success();
      await ctx.runMutation(internal.domains.coach_access.interface.consume, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      return completed;
    } catch (error) {
      if (pendingSession) {
        await ctx.runMutation(internal.domains.reading.lab_interface.fail, {
          id: pendingSession._id as Id<"readingLabPieces">,
          error: error instanceof ConvexError && typeof error.data === "string"
            ? error.data
            : error instanceof Error ? error.message : "Reading generation failed.",
        });
      }
      event.endTiming("total").failure(error instanceof Error ? error : "Unknown error");
      event.set("reading.orientation_attempt_count", orientationAttemptCount);
      await ctx.runMutation(internal.domains.coach_access.interface.release, { claimId: reservation.claimId });
      await scheduleWideEvent(ctx, event);
      throw error;
    }
  },
});

export {
  generate,
};
