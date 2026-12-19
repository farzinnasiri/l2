"use node";

import { v } from "convex/values";
import { internal } from "../../_generated/api";
import { internalAction } from "../../_generated/server";
import { structuredOutput } from "../../platform/ai/service";
import { withL2AiTrace } from "../../platform/observability/ai_telemetry";
import { createConvexWideEvent, scheduleWideEvent } from "../../platform/observability/wide_events";
import type { ZoneWriterContext } from "./prompt_context";
import { writtenExchange, zoneExchangePrompt, zoneExchangeSchema } from "./prompts/exchange.prompt";
import { zoneJudgement, zoneReplyPrompt, zoneReplySchema } from "./prompts/reply.prompt";

const REPLY_TIMEOUT_MS = 6_000;
const WRITER_TIMEOUT_MS = 10_000;

async function written(context: ZoneWriterContext, writingId: string) {
  const output = await structuredOutput(zoneExchangeSchema, zoneExchangePrompt(context), {
    model: "zoneWriter", name: "zone_writer", accessPlanKey: context.accessPlanKey,
    temperature: 0.9, maxTokens: 1_400, maxRetries: 0, timeoutMs: WRITER_TIMEOUT_MS,
  });
  const { exchange, learned } = writtenExchange(output, { writingId: writingId.slice(0, 8), topic: context.topic, language: context.language, said: context.said });
  if (!exchange) throw new Error("Zone writer had no usable exchange");
  return { exchange, learned };
}

export const writeExchange = internalAction({
  args: { sessionId: v.id("zoneSessions"), writingId: v.string() },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const context = await ctx.runQuery(internal.domains.zone.interface.writerSource, args);
    if (!context) return null;
    const event = createConvexWideEvent("zone_writer").setUser(String(context.userId));
    event.set("zone.session_id", String(args.sessionId)).set("zone.language", context.language)
      .set("zone.energy", context.energy).set("zone.first", context.first).set("zone.stage", context.stage);
    const startedAt = Date.now();
    try {
      const result = await withL2AiTrace(ctx, {
        actorId: String(context.userId), feature: "zone_writer", sessionId: String(args.sessionId),
        properties: { "learning_profile.id": String(context.learningProfileId) },
      }, async () => await written(context, args.writingId).catch(() => {
        event.set("zone.second_attempt", true);
        return written(context, args.writingId);
      }));
      await ctx.runMutation(internal.domains.zone.interface.exchangeWritten, { ...args, written: result });
      event.set("zone.latency_ms", Date.now() - startedAt);
      await scheduleWideEvent(ctx, event.success());
    } catch (error) {
      await ctx.runMutation(internal.domains.zone.interface.exchangeWritten, { ...args, written: null });
      event.set("zone.latency_ms", Date.now() - startedAt);
      await scheduleWideEvent(ctx, event.failure(error instanceof Error ? error.name : "UnknownError", "zone-writer-failed"));
      console.error("Zone writer failed", error instanceof Error ? error.message : "unknown");
    }
    return null;
  },
});

export const reply = internalAction({
  args: { sessionId: v.id("zoneSessions"), turn: v.number() },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const context = await ctx.runQuery(internal.domains.zone.interface.replySource, args);
    if (!context) return null;
    const event = createConvexWideEvent("zone_reply").setUser(String(context.userId));
    event.set("zone.session_id", String(args.sessionId)).set("zone.language", context.language);
    const startedAt = Date.now();
    const settle = { ...args, key: context.key };
    try {
      await withL2AiTrace(ctx, {
        actorId: String(context.userId), feature: "zone_reply", sessionId: String(args.sessionId),
        properties: { "learning_profile.id": String(context.learningProfileId), "zone.turn": args.turn },
      }, async () => {
        const output = await structuredOutput(zoneReplySchema, zoneReplyPrompt(context), {
          model: "zoneReply", name: "zone_reply", accessPlanKey: context.accessPlanKey,
          temperature: 0.4, maxTokens: 700, maxRetries: 0, timeoutMs: REPLY_TIMEOUT_MS,
        });
        const judgement = zoneJudgement(output, context);
        event.set("zone.outcome", judgement.outcome).set("zone.model_ms", Date.now() - startedAt);
        await ctx.runMutation(internal.domains.zone.interface.replied, { ...settle, judgement });
      });
      await scheduleWideEvent(ctx, event.success());
    } catch (error) {
      await ctx.runMutation(internal.domains.zone.interface.replied, { ...settle, judgement: null });
      await scheduleWideEvent(ctx, event.failure(error instanceof Error ? error.name : "UnknownError", "zone-reply-failed"));
      console.error("Zone reply failed", error instanceof Error ? error.message : "unknown");
    }
    return null;
  },
});
