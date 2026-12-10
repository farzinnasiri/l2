import { afterEach, describe, expect, it, vi } from "vitest";
import { withAiTrace, type AiGenerationRecord } from "../observability/ai_telemetry_core";
import { aiCostEntry } from "../observability/ai_telemetry";
import { observeLangChainCall, PricedChatOpenRouter } from "./service";

afterEach(() => vi.unstubAllGlobals());

describe("OpenRouter prices", () => {
  it("carry each call's cost from the response to the cost ledger", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({
      id: "gen-1",
      model: "google/gemini-4-neon",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: "Ciao!" } }],
      usage: { prompt_tokens: 120, completion_tokens: 8, total_tokens: 128, cost: 0.000412 },
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    const model = new PricedChatOpenRouter("google/gemini-4-neon", { apiKey: "test", maxRetries: 0 });
    const records: AiGenerationRecord[] = [];

    await withAiTrace(
      { actorId: "learner", feature: "coaching" },
      { async captureGeneration(record) { records.push(record); } },
      async () => await observeLangChainCall("hi", { operation: "test", provider: "openrouter", model: "google/gemini-4-neon" }, async () => {
        const response = await model.invoke("hi");
        return { response, value: response.content };
      }),
    );

    expect(records).toHaveLength(1);
    expect(aiCostEntry(records[0]!)).toMatchObject({ inputTokens: 120, outputTokens: 8, costUsd: 0.000412, failed: false });
  });
});
