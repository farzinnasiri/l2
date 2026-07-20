import { describe, expect, it, vi } from "vitest";
import { createPostHogAiTelemetryAdapter } from "./adapters/posthog";
import {
  observeGeneration,
  withAiTrace,
  type AiGenerationRecord,
  type AiTelemetryAdapter,
} from "./index";

class RecordingAdapter implements AiTelemetryAdapter {
  readonly records: AiGenerationRecord[] = [];
  async captureGeneration(record: AiGenerationRecord) {
    this.records.push(record);
  }
}

describe("AI observability boundary", () => {
  it("correlates a generation while redacting credentials before delivery", async () => {
    const adapter = new RecordingAdapter();

    await withAiTrace(
      { actorId: "learner-1", feature: "coaching", sessionId: "session-1" },
      adapter,
      async () => observeGeneration(
        {
          operation: "coach.turn",
          provider: "openrouter",
          model: "model-1",
          input: { content: "Ciao", apiKey: "must-not-leak" },
        },
        async () => ({ value: "Salve", output: { content: "Salve" } }),
      ),
    );

    expect(adapter.records).toHaveLength(1);
    expect(adapter.records[0]).toMatchObject({
      actorId: "learner-1",
      sessionId: "session-1",
      input: { content: "Ciao", apiKey: "[REDACTED]" },
      output: { content: "Salve" },
    });
    expect(adapter.records[0].traceId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("records provider failure and rethrows the original error", async () => {
    const adapter = new RecordingAdapter();
    const failure = Object.assign(new Error("Bearer secret-token-value"), { status: 429 });

    await expect(withAiTrace(
      { actorId: "learner-1", feature: "reading" },
      adapter,
      async () => observeGeneration(
        { operation: "reading.generate", provider: "openai", model: "model-1", input: "prompt" },
        async () => { throw failure; },
      ),
    )).rejects.toBe(failure);

    expect(adapter.records[0].httpStatus).toBe(429);
    expect(adapter.records[0].error?.message).not.toContain("secret-token-value");
  });

  it("isolates telemetry failures from the product result and flushes at the trace boundary", async () => {
    const flush = vi.fn(async () => undefined);
    const adapter: AiTelemetryAdapter = {
      async captureGeneration() { throw new Error("telemetry unavailable"); },
      flush,
    };

    const result = await withAiTrace(
      { actorId: "learner-1", feature: "translation" },
      adapter,
      async () => observeGeneration(
        { operation: "term.translate", provider: "openai", model: "model-1", input: "ciao" },
        async () => ({ value: "hello", output: "hello" }),
      ),
    );

    expect(result).toBe("hello");
    expect(flush).toHaveBeenCalledOnce();
  });

  it("maps metadata-only traces to the vendor without content", async () => {
    const capture = vi.fn(async () => undefined);
    const adapter = createPostHogAiTelemetryAdapter(capture);
    await adapter.captureGeneration({
      generationId: "generation-1",
      traceId: "trace-1",
      actorId: "learner-1",
      feature: "sensitive-flow",
      contentPolicy: "metadata_only",
      operation: "sensitive.generate",
      provider: "openai",
      model: "model-1",
      input: undefined,
      output: undefined,
      startedAt: "2026-07-20T12:00:00.000Z",
      latencyMs: 250,
    });

    expect(capture).toHaveBeenCalledWith(expect.objectContaining({
      distinctId: "learner-1",
      input: undefined,
      output: undefined,
      privacyMode: true,
      properties: expect.objectContaining({ "$ai_span_id": "generation-1" }),
    }));
  });
});
