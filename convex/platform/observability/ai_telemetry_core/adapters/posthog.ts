import type { CaptureAiGenerationOptions } from "@posthog/ai";
import type { AiGenerationRecord, AiTelemetryAdapter } from "../types";

export type PostHogGenerationCapture = (
  options: CaptureAiGenerationOptions,
) => Promise<void>;

function definedProperties(
  entries: Array<[string, string | number | boolean | undefined]>,
) {
  return Object.fromEntries(
    entries.filter((entry): entry is [string, string | number | boolean] => entry[1] !== undefined),
  );
}

export function createPostHogAiTelemetryAdapter(
  capture: PostHogGenerationCapture,
  flush?: () => Promise<void>,
): AiTelemetryAdapter {
  return {
    async captureGeneration(record: AiGenerationRecord) {
      await capture({
        distinctId: record.actorId,
        traceId: record.traceId,
        provider: record.provider,
        model: record.model,
        input: record.input,
        output: record.output,
        modelParameters: record.modelParameters,
        baseURL: record.baseUrl,
        httpStatus: record.httpStatus,
        latency: record.latencyMs / 1_000,
        usage: record.usage,
        tools: record.tools,
        stopReason: record.finishReason,
        completionId: record.completionId,
        providerMetadata: record.providerMetadata,
        error: record.error,
        privacyMode: record.contentPolicy === "metadata_only",
        captureImmediate: false,
        properties: {
          ...record.properties,
          ...definedProperties([
            ["$ai_session_id", record.sessionId],
            ["$ai_span_id", record.generationId],
            ["$ai_span_name", record.operation],
            ["$ai_parent_id", record.traceId],
            ["l2.feature", record.feature],
            ["l2.correlation_id", record.correlationId],
            ["l2.started_at", record.startedAt],
            ["$ai_total_cost_usd", record.usage?.costUsd],
          ]),
        },
      });
    },
    ...(flush ? { flush } : {}),
  };
}
