"use node";

import { z } from "zod";
import { v } from "convex/values";
import { internalAction, type ActionCtx } from "../../../_generated/server";
import { internal } from "../../../_generated/api";
import type { Id } from "../../../_generated/dataModel";
import { structuredOutput } from "../../../platform/ai/service";
import { withL2AiTrace } from "../../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../../platform/observability/wide_events";
import { LANGUAGES } from "../../../../src/domains/learning-profile/languages";
import { LEARNER_PORTRAIT_LIMITS } from "../../../../src/domains/coaching/learner-portrait";
import {
  buildLearnerPortraitWriterPrompt,
  LEARNER_PORTRAIT_WRITER_SYSTEM_PROMPT,
} from "../prompts/learner-portrait.prompt";

const item = z.string().max(LEARNER_PORTRAIT_LIMITS.itemCharacters * 2);
const section = z.array(item).max(LEARNER_PORTRAIT_LIMITS.itemsPerSection * 2);

const portraitSchema = z.object({
  notes: z.object({
    now: section.describe("What's going on in their life now."),
    comingUp: section.describe("Dated upcoming events, plans and deadlines."),
    people: section.describe("People in their life: first name or role, and relation."),
    loves: section.describe("What they love and are into."),
    weighsOn: section.describe("Worries, fears, frustrations they expressed."),
    talkStyle: section.describe("How they talk and how they like to be talked to."),
    threads: section.describe("Open threads to follow up, promises, shared jokes."),
    curiousAbout: section.describe("Specific personal questions L2 wants to ask next."),
    language: section.describe("Recurring slips with fixes, and recent wins."),
  }),
  recentConversations: z.array(z.object({
    date: z.string().describe("Local date YYYY-MM-DD."),
    gist: z.string().max(LEARNER_PORTRAIT_LIMITS.gistCharacters * 2),
  })).max(LEARNER_PORTRAIT_LIMITS.recentConversations * 2),
});

function localTime(timestamp: number, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
}

function localDate(timestamp: number, timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(timestamp));
  } catch {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
}

type RefreshResult = { status: "refreshed" | "not_due" | "in_progress" | "failed"; messages: number };

async function runRefresh(
  ctx: ActionCtx,
  args: { learningProfileId: Id<"learningProfiles">; currentConversationId?: Id<"chatSessions">; force?: boolean },
): Promise<RefreshResult> {
  const claim = await ctx.runMutation(internal.domains.coaching.portrait.interface.claimRefresh, args);
  if (!claim.claimed) return { status: claim.reason === "in_progress" ? "in_progress" : "not_due", messages: 0 };
  const event = createConvexWideEvent("learner_portrait_refresh")
    .setUser(String(args.learningProfileId))
    .set("portrait.messages", claim.messages.length)
    .set("portrait.forced", Boolean(args.force))
    .startTiming("total");
  try {
    const [context, clock] = await Promise.all([
      ctx.runQuery(internal.domains.coaching.portrait.interface.getWriterContext, { learningProfileId: args.learningProfileId }),
      ctx.runQuery(internal.domains.learning_plan.plan_awareness.getForPrompt, { learningProfileId: args.learningProfileId }),
    ]);
    if (!context) throw new Error("Learning profile not found");
    const conversationNumbers = new Map<string, number>();
    const messages = claim.messages.map((message) => {
      const key = String(message.conversationId);
      if (!conversationNumbers.has(key)) conversationNumbers.set(key, conversationNumbers.size + 1);
      return {
        conversation: conversationNumbers.get(key)!,
        localTime: localTime(message.createdAt, clock.timeZone),
        speaker: message.role === "user" ? "Learner" as const : "L2" as const,
        content: message.content.slice(0, 2_000),
      };
    });
    const updated = await withL2AiTrace({
      actorId: String(args.learningProfileId),
      feature: "learner_portrait",
      contentPolicy: "metadata_only",
      properties: { "portrait.messages": messages.length },
    }, async () => await structuredOutput(portraitSchema, [
      { role: "system", content: LEARNER_PORTRAIT_WRITER_SYSTEM_PROMPT },
      { role: "user", content: buildLearnerPortraitWriterPrompt({
        learnerName: context.learnerName,
        learningLanguage: LANGUAGES[context.language as keyof typeof LANGUAGES]?.label ?? context.language,
        todayLocal: localDate(Date.now(), clock.timeZone),
        timeZone: clock.timeZone,
        portrait: claim.portrait,
        messages,
      }) },
    ], {
      name: "learner_portrait",
      model: "learnerPortrait",
      temperature: 0.3,
      maxTokens: 4_000,
      accessPlanKey: context.accessPlanKey,
    }));
    await ctx.runMutation(internal.domains.coaching.portrait.interface.saveRefresh, {
      learningProfileId: args.learningProfileId,
      claimedAt: claim.claimedAt,
      notes: updated.notes,
      recentConversations: updated.recentConversations,
      processedThrough: claim.processedThrough,
    });
    event.endTiming("total").success();
    await scheduleWideEvent(ctx, event);
    return { status: "refreshed", messages: claim.messages.length };
  } catch (error) {
    await ctx.runMutation(internal.domains.coaching.portrait.interface.releaseRefresh, {
      learningProfileId: args.learningProfileId,
      claimedAt: claim.claimedAt,
    });
    event.endTiming("total").failure(error instanceof Error ? error : "Learner portrait refresh failed");
    await scheduleWideEvent(ctx, event);
    return { status: "failed", messages: claim.messages.length };
  }
}

/** Scheduled after each ordinary General Conversation turn; usually exits without work. */
export const refresh = internalAction({
  args: { learningProfileId: v.id("learningProfiles"), currentConversationId: v.optional(v.id("chatSessions")) },
  handler: async (ctx, args) => {
    await runRefresh(ctx, args);
    return null;
  },
});

/** Folds all existing history in, in bounded batches. Run by hand for existing learners. */
export const rebuild = internalAction({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args): Promise<RefreshResult[]> => {
    const results: RefreshResult[] = [];
    for (let batch = 0; batch < 20; batch += 1) {
      const result = await runRefresh(ctx, { learningProfileId: args.learningProfileId, force: true });
      results.push(result);
      if (result.status !== "refreshed") break;
    }
    return results;
  },
});
