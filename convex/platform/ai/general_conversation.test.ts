import { afterEach, expect, it, vi } from "vitest";
import { runGeneralConversationTurn } from "./general_conversation";

// Exercise LangChain's serialization too: its model detection can silently drop
// reasoning settings for newly released models.
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("sends Terra reasoning and completion limits through Responses", async () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  const requests: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_input: unknown, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({
      id: "resp-test", object: "response", created_at: 0, status: "completed",
      model: "gpt-6.1-terra",
      output: [{ id: "msg-test", type: "message", status: "completed", role: "assistant", content: [{ type: "output_text", text: JSON.stringify({ move: { kind: "help", note: "Offer practice." }, bubbles: ["Ready to practice?"], expression: null, phrasePack: null, phrasePackOffer: null, catchUpProgress: null, suggestions: ["Let's practice.", "Not now."] }), annotations: [] }] }],
      usage: { input_tokens: 10, output_tokens: 10, total_tokens: 20, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } },
    }), { status: 200, headers: { "content-type": "application/json" } });
  }));

  const reply = await runGeneralConversationTurn([{ role: "user", content: "Ciao" }]);
  expect(reply.suggestions).toEqual(["Let's practice.", "Not now."]);
  expect(reply.bubbles).toEqual(["Ready to practice?"]);

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    model: "gpt-6.1-terra",
    reasoning: { effort: "low" },
    max_output_tokens: 2048,
    text: { format: { type: "json_schema" } },
  });
  for (const unsupported of ["temperature", "top_p", "logprobs", "top_logprobs", "max_tokens"]) {
    expect(requests[0]).not.toHaveProperty(unsupported);
  }
});
