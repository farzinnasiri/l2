import { describe, expect, it } from "vitest";
import { parseBackendUsage } from "./live";

const completedResponse = (model: string, extra: Record<string, unknown> = {}) => ({
  type: "response.event",
  event: {
    type: "response.completed",
    response: {
      id: `resp_${model}`,
      model,
      usage: {
        input_tokens: 1_000,
        input_tokens_details: { cached_tokens: 400 },
        output_tokens: 200,
        output_tokens_details: { reasoning_tokens: 40 },
      },
      ...extra,
    },
  },
});

describe("OpenAI Live usage telemetry", () => {
  it("parses completed nested Response usage without leaking response content", () => {
    const usage = parseBackendUsage(completedResponse("gpt-5.6-luna", {
      id: "resp_123",
      service_tier: "priority",
      output: [{ type: "message", content: [{ type: "output_text", text: "private transcript" }] }],
    }));
    expect(usage).toEqual({
      responseId: "resp_123",
      model: "gpt-5.6-luna",
      serviceTier: "priority",
      inputTokens: 1_000,
      cachedInputTokens: 400,
      outputTokens: 200,
      reasoningTokens: 40,
      outcome: "completed",
      estimatedCostUsd: 0.000368,
      pricingVersion: "2026-09-13-standard",
    });
    expect(usage).not.toHaveProperty("output");
    expect(usage).not.toHaveProperty("content");
  });

  it.each([
    ["gpt-5.6-luna", 0.000368, "2026-09-13-standard"],
    ["gpt-6.1-terra", 0.00162, "2026-10-26-terra61-standard"],
    ["gpt-6-luna", 0.000164, "2026-09-23-luna6-standard"],
  ])("prices %s delegated usage with its current rates", (model, estimatedCostUsd, pricingVersion) => {
    expect(parseBackendUsage(completedResponse(model))).toMatchObject({ model, estimatedCostUsd, pricingVersion });
  });

  it("ignores unattributable provider events and clamps malformed token counts", () => {
    expect(parseBackendUsage({ type: "response.event", event: { type: "response.completed", response: { usage: { input_tokens: 10 } } } })).toBeNull();
    expect(parseBackendUsage({ type: "session.usage.updated", usage: { seconds: 20 } })).toBeNull();

    const usage = parseBackendUsage({
      type: "response.event",
      event: {
        type: "response.failed",
        response: {
          id: "resp_malformed_usage",
          usage: {
            input_tokens: 10,
            input_tokens_details: { cached_tokens: 100 },
            output_tokens: -20,
            output_tokens_details: { reasoning_tokens: -1 },
          },
        },
      },
    });
    expect(usage).toMatchObject({ inputTokens: 10, cachedInputTokens: 10, outputTokens: 0, reasoningTokens: 0 });
    expect(usage?.estimatedCostUsd).toBeCloseTo(0.0000005, 12);
  });
});
