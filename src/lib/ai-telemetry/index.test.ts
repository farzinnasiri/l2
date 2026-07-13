import { describe, expect, it, vi } from "vitest";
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

describe("AI telemetry", () => {
  it("captures a sanitized generation with trace and session correlation", async () => {
    const adapter = new RecordingAdapter();

    const value = await withAiTrace(
      {
        actorId: "user-1",
        feature: "chat",
        sessionId: "chat-1",
        correlationId: "turn-1",
      },
      adapter,
      async () => observeGeneration(
        {
          operation: "chat.general_turn",
          provider: "openrouter",
          model: "openai/gpt-5.4",
          input: [
            { role: "user", content: "Ciao" },
            { role: "system", apiKey: "must-not-leak" },
          ],
        },
        async () => ({
          value: "Hello",
          output: { role: "assistant", content: "Hello" },
          usage: { inputTokens: 12, outputTokens: 3 },
          finishReason: "stop",
        }),
      ),
    );

    expect(value).toBe("Hello");
    expect(adapter.records).toHaveLength(1);
    expect(adapter.records[0]).toMatchObject({
      actorId: "user-1",
      feature: "chat",
      sessionId: "chat-1",
      correlationId: "turn-1",
      operation: "chat.general_turn",
      provider: "openrouter",
      model: "openai/gpt-5.4",
      input: [
        { role: "user", content: "Ciao" },
        { role: "system", apiKey: "[REDACTED]" },
      ],
      output: { role: "assistant", content: "Hello" },
      usage: { inputTokens: 12, outputTokens: 3 },
      finishReason: "stop",
    });
    expect(adapter.records[0].traceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(adapter.records[0].generationId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("records a provider failure and rethrows the original error", async () => {
    const adapter = new RecordingAdapter();
    const providerError = new TypeError("provider unavailable");

    await expect(withAiTrace(
      { actorId: "user-1", feature: "reading_lab" },
      adapter,
      async () => observeGeneration(
        {
          operation: "reading_lab.draft",
          provider: "openai",
          model: "gpt-5.4",
          input: "prompt",
        },
        async () => {
          throw providerError;
        },
      ),
    )).rejects.toBe(providerError);

    expect(adapter.records).toHaveLength(1);
    expect(adapter.records[0]).toMatchObject({
      error: {
        type: "TypeError",
        message: "provider unavailable",
      },
    });
  });

  it("does not let adapter failures change a successful model result", async () => {
    const adapter: AiTelemetryAdapter = {
      async captureGeneration() {
        throw new Error("telemetry unavailable");
      },
    };

    const result = await withAiTrace(
      { actorId: "user-1", feature: "translation" },
      adapter,
      async () => observeGeneration(
        {
          operation: "term.translate",
          provider: "openai",
          model: "gpt-5.4-mini",
          input: "ciao",
        },
        async () => ({ value: "hello", output: "hello" }),
      ),
    );

    expect(result).toBe("hello");
  });

  it("supports metadata-only traces without exposing content", async () => {
    const adapter = new RecordingAdapter();

    await withAiTrace(
      {
        actorId: "user-1",
        feature: "sensitive_flow",
        contentPolicy: "metadata_only",
      },
      adapter,
      async () => observeGeneration(
        {
          operation: "sensitive.generate",
          provider: "openai",
          model: "gpt-5.4",
          input: "private prompt",
        },
        async () => ({ value: "private output", output: "private output" }),
      ),
    );

    expect(adapter.records[0].input).toBeUndefined();
    expect(adapter.records[0].output).toBeUndefined();
    expect(adapter.records[0]).toMatchObject({
      contentPolicy: "metadata_only",
      operation: "sensitive.generate",
    });
  });

  it("captures provider status metadata and redacts credentials in errors", async () => {
    const adapter = new RecordingAdapter();
    const providerError = Object.assign(
      new Error("Bearer secret-token-value sk-1234567890abcdefghijkl"),
      { status: 429, request_id: "request-1" },
    );

    await expect(withAiTrace(
      { actorId: "user-1", feature: "chat" },
      adapter,
      async () => observeGeneration(
        { operation: "chat", provider: "openai", model: "gpt", input: "hello" },
        async () => { throw providerError; },
      ),
    )).rejects.toBe(providerError);

    expect(adapter.records[0]).toMatchObject({
      httpStatus: 429,
      providerMetadata: { request_id: "request-1" },
    });
    expect(adapter.records[0].error?.message).not.toContain("secret-token-value");
    expect(adapter.records[0].error?.message).not.toContain("sk-1234567890");
  });

  it("flushes once after all generations in a trace", async () => {
    const recording = new RecordingAdapter();
    const flush = vi.fn(async (): Promise<void> => undefined);
    const adapter: AiTelemetryAdapter = {
      captureGeneration: async (record) => await recording.captureGeneration(record),
      flush,
    };

    await withAiTrace(
      { actorId: "user-1", feature: "reading" },
      adapter,
      async () => {
        await observeGeneration(
          { operation: "plan", provider: "openai", model: "gpt", input: "plan" },
          async () => ({ value: "plan", output: "plan" }),
        );
        await observeGeneration(
          { operation: "draft", provider: "openai", model: "gpt", input: "draft" },
          async () => ({ value: "draft", output: "draft" }),
        );
      },
    );

    expect(recording.records).toHaveLength(2);
    expect(flush).toHaveBeenCalledOnce();
  });
});
