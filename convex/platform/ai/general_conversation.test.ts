import { afterEach, expect, it, vi } from "vitest";
import { runGeneralConversationTurn } from "./general_conversation";

// Exercise LangChain's serialization too: its model detection can silently drop
// reasoning settings for newly released models.
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("sends the requested reasoning effort and completion budget to Astra without sampling parameters", async () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  const requests: Record<string, unknown>[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_input: unknown, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({
      id: "chatcmpl-test", object: "chat.completion", created: 0,
      model: "gpt-6-astra",
      choices: [{ index: 0, finish_reason: "stop", message: {
        role: "assistant", content: JSON.stringify({ message: "Ready to practice?", expression: null, phrasePack: null, phrasePackOffer: null, suggestions: ["Let's practice.", "Not now."] }),
      } }],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    }), { status: 200, headers: { "content-type": "application/json" } });
  }));

  const reply = await runGeneralConversationTurn([{ role: "user", content: "Ciao" }]);
  expect(reply.suggestions).toEqual(["Let's practice.", "Not now."]);

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    model: "gpt-6-astra",
    reasoning_effort: "low",
    max_completion_tokens: 2048,
    response_format: { type: "json_schema" },
  });
  for (const unsupported of ["temperature", "top_p", "logprobs", "top_logprobs", "max_tokens"]) {
    expect(requests[0]).not.toHaveProperty(unsupported);
  }
});
