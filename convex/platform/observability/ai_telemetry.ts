"use node";

import { captureAiGeneration } from "@posthog/ai";
import { PostHog } from "posthog-node";
import type { ActionCtx } from "../../_generated/server";
import { internal } from "../../_generated/api";
import {
  withAiTrace,
  type AiGenerationRecord,
  type AiTelemetryAdapter,
  type AiTrace,
  type AiTraceContext,
} from "./ai_telemetry_core";
import { createPostHogAiTelemetryAdapter } from "./ai_telemetry_core/adapters/posthog";
import type { AiCostEntry } from "./ai_costs";

const noopAdapter: AiTelemetryAdapter = {
  async captureGeneration() {},
};

let configuredAdapter: AiTelemetryAdapter | undefined;

function telemetryAdapter(): AiTelemetryAdapter {
  if (configuredAdapter) return configuredAdapter;
  const projectToken = process.env.POSTHOG_PROJECT_TOKEN;
  const host = process.env.POSTHOG_HOST;
  if (!projectToken || !host) return noopAdapter;

  const client = new PostHog(projectToken, {
    host,
    flushAt: 100,
    flushInterval: 0,
  });
  configuredAdapter = createPostHogAiTelemetryAdapter(
    async (options) => await captureAiGeneration(client, options),
    async () => await client.flush(),
  );
  return configuredAdapter;
}

export function aiCostEntry(record: AiGenerationRecord): AiCostEntry {
  return {
    actorId: record.actorId,
    feature: record.feature,
    sessionId: record.sessionId,
    operation: record.operation,
    provider: record.provider,
    model: record.model,
    inputTokens: record.usage?.inputTokens ?? 0,
    cachedInputTokens: record.usage?.cacheReadInputTokens ?? 0,
    outputTokens: record.usage?.outputTokens ?? 0,
    reasoningTokens: record.usage?.reasoningTokens ?? 0,
    costUsd: record.usage?.costUsd ?? (record.error ? 0 : undefined),
    failed: Boolean(record.error),
    latencyMs: Math.round(record.latencyMs),
  };
}

/** Traces AI work to PostHog and writes what each call cost to the ledger, even when the work fails. */
export async function withL2AiTrace<T>(
  ctx: Pick<ActionCtx, "runMutation">,
  context: AiTraceContext,
  work: (trace: AiTrace) => Promise<T>,
): Promise<T> {
  const generations: AiGenerationRecord[] = [];
  const telemetry = telemetryAdapter();
  const ledger: AiTelemetryAdapter = {
    async captureGeneration(record) {
      generations.push(record);
      await telemetry.captureGeneration(record);
    },
    ...(telemetry.flush ? { flush: telemetry.flush } : {}),
  };
  try {
    return await withAiTrace(context, ledger, work);
  } finally {
    if (generations.length) {
      await ctx.runMutation(internal.platform.observability.ai_costs.record, {
        entries: generations.map(aiCostEntry),
      }).catch((error: unknown) => console.warn("AI cost ledger write failed", {
        feature: context.feature,
        errorType: error instanceof Error ? error.name : "UnknownError",
      }));
    }
  }
}
