import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveSession, parseBackendUsage } from "./live";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("OpenAI Live provider boundary", () => {
  it("sends only the session configuration resolved by the owning domain", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      session: { id: "live_123", expires_at: 1234 },
      transport: { sdp: "answer-sdp" },
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    const configuration = {
      model: "live-model",
      voice: "voice-id",
      instructions: "resolved live policy",
      delegation: {
        model: "delegated-model",
        reasoningEffort: "medium",
        instructions: "resolved delegation policy",
        maxOutputTokens: 192,
        serviceTier: "priority",
      },
    };

    await expect(createLiveSession({
      apiKey: "test-key",
      sdp: "offer-sdp",
      configuration,
      signal: new AbortController().signal,
    })).resolves.toEqual({
      providerSessionId: "live_123",
      answerSdp: "answer-sdp",
      expiresAt: 1234,
    });

    const request = fetch.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(request.body));
    expect(body.session).toMatchObject({
      model: "live-model",
      instructions: "resolved live policy",
      audio: { output: { voice: "voice-id" } },
      delegation: {
        responses: {
          model: "delegated-model",
          reasoning: { effort: "medium" },
          instructions: "resolved delegation policy",
          max_output_tokens: 192,
          service_tier: "priority",
        },
      },
    });
    expect(body.transport).toEqual({ type: "webrtc", sdp: "offer-sdp" });
  });

  it("parses completed nested Response usage without treating response content as telemetry", () => {
    const usage = parseBackendUsage({
      type: "response.event",
      event: {
        type: "response.completed",
        response: {
          id: "resp_123",
          model: "gpt-5.6-luna",
          service_tier: "priority",
          output: [{ type: "message", content: [{ type: "output_text", text: "private transcript" }] }],
          usage: {
            input_tokens: 1_000,
            input_tokens_details: { cached_tokens: 400 },
            output_tokens: 200,
            output_tokens_details: { reasoning_tokens: 40 },
          },
        },
      },
    });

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

  it("prices Terra 6.1 delegated usage with its current rates", () => {
    const usage = parseBackendUsage({
      type: "response.event",
      event: {
        type: "response.completed",
        response: {
          id: "resp_terra61",
          model: "gpt-6.1-terra",
          usage: {
            input_tokens: 1_000,
            input_tokens_details: { cached_tokens: 400 },
            output_tokens: 200,
          },
        },
      },
    });
    expect(usage).toMatchObject({
      model: "gpt-6.1-terra",
      estimatedCostUsd: 0.00162,
      pricingVersion: "2026-10-26-terra61-standard",
    });
  });

  it("prices Luna 6 delegated usage with its current rates", () => {
    const usage = parseBackendUsage({
      type: "response.event",
      event: {
        type: "response.completed",
        response: {
          id: "resp_luna6",
          model: "gpt-6-luna",
          usage: {
            input_tokens: 1_000,
            input_tokens_details: { cached_tokens: 400 },
            output_tokens: 200,
          },
        },
      },
    });
    expect(usage).toMatchObject({
      model: "gpt-6-luna",
      estimatedCostUsd: 0.000164,
      pricingVersion: "2026-09-23-luna6-standard",
    });
  });

  it("ignores incomplete provider observations that cannot be attributed", () => {
    expect(parseBackendUsage({
      type: "response.event",
      event: { type: "response.completed", response: { usage: { input_tokens: 10 } } },
    })).toBeNull();
    expect(parseBackendUsage({ type: "session.usage.updated", usage: { seconds: 20 } }))
      .toBeNull();
  });

  it("bounds malformed provider token counts before estimating spend", () => {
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
    expect(usage).toMatchObject({
      inputTokens: 10,
      cachedInputTokens: 10,
      outputTokens: 0,
      reasoningTokens: 0,
    });
    expect(usage?.estimatedCostUsd).toBeCloseTo(0.0000005, 12);
  });
});
