import { describe, expect, it, vi } from "vitest";
import { createPostHogAiTelemetryAdapter } from "./posthog";
import type { AiGenerationRecord } from "../types";

const record: AiGenerationRecord = {
  generationId: "generation-1",
  traceId: "trace-1",
  actorId: "user-1",
  feature: "chat",
  sessionId: "chat-1",
  correlationId: "turn-1",
  contentPolicy: "full",
  operation: "chat.general_turn",
  provider: "openrouter",
  model: "openai/gpt-5.4",
  input: [{ role: "user", content: "Ciao" }],
  output: { role: "assistant", content: "Hello" },
  usage: { inputTokens: 12, outputTokens: 3, reasoningTokens: 2 },
  finishReason: "stop",
  startedAt: "2026-07-13T12:00:00.000Z",
  latencyMs: 1_250,
};

describe("PostHog AI telemetry adapter", () => {
  it("keeps PostHog event names and properties behind the adapter seam", async () => {
    const capture = vi.fn(async () => undefined);
    const adapter = createPostHogAiTelemetryAdapter(capture);

    await adapter.captureGeneration(record);

    expect(capture).toHaveBeenCalledWith({
      distinctId: "user-1",
      traceId: "trace-1",
      provider: "openrouter",
      model: "openai/gpt-5.4",
      input: [{ role: "user", content: "Ciao" }],
      output: { role: "assistant", content: "Hello" },
      usage: {
        inputTokens: 12,
        outputTokens: 3,
        reasoningTokens: 2,
      },
      latency: 1.25,
      stopReason: "stop",
      privacyMode: false,
      captureImmediate: false,
      properties: {
        "$ai_session_id": "chat-1",
        "$ai_span_id": "generation-1",
        "$ai_span_name": "chat.general_turn",
        "$ai_parent_id": "trace-1",
        "l2.feature": "chat",
        "l2.correlation_id": "turn-1",
        "l2.started_at": "2026-07-13T12:00:00.000Z",
      },
    });
  });

  it("flushes at the trace boundary and protects reserved properties", async () => {
    const capture = vi.fn(async () => undefined);
    const flush = vi.fn(async () => undefined);
    const adapter = createPostHogAiTelemetryAdapter(capture, flush);

    await adapter.captureGeneration({
      ...record,
      properties: { "$ai_span_id": "caller-value" },
    });
    await adapter.flush?.();

    expect(capture).toHaveBeenCalledWith(expect.objectContaining({
      properties: expect.objectContaining({ "$ai_span_id": "generation-1" }),
    }));
    expect(flush).toHaveBeenCalledOnce();
  });
});
