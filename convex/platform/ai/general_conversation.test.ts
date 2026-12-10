import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { structuredOutput, textOutput, conversationToolOutput } from "./service";
import { runGeneralConversationTurn } from "./general_conversation";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

it("sends Gemini 4 Neon reasoning and structured output through OpenRouter", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const requests: Record<string, unknown>[] = [];
  const payload = {
    move: { kind: "help", note: "Offer practice." },
    bubbles: ["Ready to practice?"],
    expression: null,
    phrasePack: null,
    phrasePackOffer: null,
    reaction: null,
    suggestions: ["Let's practice.", "Not now."],
  };
  vi.stubGlobal("fetch", vi.fn(async (_input: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    requests.push(body);
    const usesTools = Array.isArray(body.tools);
    return new Response(JSON.stringify({
      id: "gen-test",
      object: "chat.completion",
      created: 0,
      model: "google/gemini-4-neon",
      choices: [{
        index: 0,
        finish_reason: usesTools ? "tool_calls" : "stop",
        message: usesTools
          ? {
              role: "assistant",
              content: null,
              tool_calls: [{
                id: "call-1",
                type: "function",
                function: { name: "chat_general_turn", arguments: JSON.stringify(payload) },
              }],
            }
          : { role: "assistant", content: JSON.stringify(payload) },
      }],
      usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
    }), { status: 200, headers: { "content-type": "application/json" } });
  }));

  const reply = await runGeneralConversationTurn([{ role: "user", content: "Ciao" }]);
  expect(reply.suggestions).toEqual(["Let's practice.", "Not now."]);
  expect(reply.bubbles).toEqual(["Ready to practice?"]);

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    model: "google/gemini-4-hydrogen",
    reasoning: { effort: "low" },
    max_tokens: 2048,
    response_format: { type: "json_schema", json_schema: { name: "chat_general_turn", strict: true } },
  });
});

const replySchema = z.object({ message: z.string().min(1), expression: z.string().nullable() });
const reply = { message: "Parlami della foto.", expression: null };
function completion(message: Record<string, unknown>, model = "google/gemini-4-neon") {
  return new Response(JSON.stringify({
    id: "gen-runtime", object: "chat.completion", created: 0, model,
    choices: [{ index: 0, finish_reason: message.tool_calls ? "tool_calls" : "stop", message: { role: "assistant", ...message } }],
    usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
  }), { headers: { "content-type": "application/json" } });
}
function toolCall(name: string, args: unknown, id = "call-1") {
  return { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
}

it.each([
  ["roleplayCallLive", "google/gemini-4-hydrogen", { effort: "low" }, 2048],
  ["translation", "deepseek/deepseek-v4.1-flash", { enabled: false }, 500],
] as const)("serializes valid reasoning and usable output budgets for %s", async (model, expectedModel, reasoning, maxTokens) => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const fetch = vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>(async () => completion({ content: JSON.stringify(reply) }));
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(replySchema, "Reply", {
    name: "runtime_reply", model, maxTokens: 500, reasoningEffort: "none",
  })).resolves.toEqual(reply);
  expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
    model: expectedModel, reasoning, max_tokens: maxTokens,
  });
});

it("uses native structured output for uncatalogued models and recovers fenced JSON and content blocks", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const fetch = vi.fn(async () => completion({ content: [{ type: "text", text: `\x60\x60\x60json\n${JSON.stringify(reply)}\n\x60\x60\x60` }] }));
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(replySchema, "Describe the photo", {
    model: "sceneDescriptionCoach", name: "scene_description_coach_turn", maxTokens: 500,
  })).resolves.toEqual(reply);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("validates every structured response and falls back without fabricating missing fields", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const fetch = vi.fn()
    .mockResolvedValueOnce(completion({ content: JSON.stringify({ message: "Incomplete" }) }))
    .mockResolvedValueOnce(completion({ content: null, tool_calls: [toolCall("scene_description_coach_turn", reply)] }));
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(replySchema, "Reply", {
    model: "sceneDescriptionCoach", name: "scene_description_coach_turn",
  })).resolves.toEqual(reply);
  expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init.body)).model))
    .toEqual(["google/gemini-4-neon", "google/gemini-4-hydrogen"]);
  fetch.mockImplementation(async () => completion({ content: JSON.stringify({ message: "" }) }));
  await expect(structuredOutput(replySchema, "Reply", {
    model: "sceneDescriptionCoach", name: "scene_description_coach_turn",
  })).rejects.toThrow("invalid structured output");
});

it("aborts a stalled structured response body and tries the fallback", async () => {
  vi.useFakeTimers();
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  let firstSignal: AbortSignal | undefined;
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (!firstSignal) {
      firstSignal = init?.signal ?? undefined;
      return { ok: true, json: () => new Promise(() => {}) };
    }
    return completion({ content: JSON.stringify(reply) });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = structuredOutput(replySchema, "Reply", {
    model: "sceneDescriptionCoach", name: "scene_description_coach_turn", timeoutMs: 100,
  });
  await vi.advanceTimersByTimeAsync(100);
  await expect(pending).resolves.toEqual(reply);
  expect(firstSignal?.aborted).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("gives plain coaching text a reasoning budget and falls back on empty content", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const fetch = vi.fn().mockResolvedValueOnce(completion({ content: "" }))
    .mockResolvedValueOnce(completion({ content: "Prova a chiedere il conto." }));
  vi.stubGlobal("fetch", fetch);
  await expect(textOutput([{ role: "user", content: "Aiutami" }], {
    model: "roleplayCoach", name: "roleplay_coach", maxTokens: 500,
  })).resolves.toBe("Prova a chiedere il conto.");
  expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init.body)).max_tokens)).toEqual([2048, 2048]);
});

it("repairs an invalid respond after a rejected effect and accepts a valid text response", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const execute = vi.fn(async () => ({ error: "No candidate" }));
  const fetch = vi.fn()
    .mockResolvedValueOnce(completion({ content: null, tool_calls: [
      toolCall("offer", {}, "offer"), toolCall("respond", { message: "Saved", expression: null }, "respond"),
    ] }))
    .mockResolvedValueOnce(completion({ content: JSON.stringify(reply) }));
  vi.stubGlobal("fetch", fetch);
  await expect(conversationToolOutput(replySchema, [{ role: "user", content: "Help" }], [
    { name: "offer", description: "Offer", schema: z.object({}), execute },
  ], { model: "generalConversation" })).resolves.toEqual(reply);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
  const secondRequest = JSON.parse(String(fetch.mock.calls[1][1].body));
  expect(secondRequest.messages.filter((message: { role: string }) => message.role === "tool"))
    .toEqual(expect.arrayContaining([expect.objectContaining({ tool_call_id: "respond", content: expect.stringContaining("required tool failed") })]));
});

it("asks for respond again as a user turn so the retry never ends on the model's own message", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const fetch = vi.fn()
    .mockResolvedValueOnce(completion({ content: "Oh dio, davvero?" }))
    .mockResolvedValueOnce(completion({ content: null, tool_calls: [toolCall("respond", reply)] }));
  vi.stubGlobal("fetch", fetch);
  await expect(conversationToolOutput(replySchema, [{ role: "user", content: "Oh dio" }], [], { model: "generalConversation" }))
    .resolves.toEqual(reply);
  const retry = JSON.parse(String(fetch.mock.calls[1][1].body)) as { messages: Array<{ role: string }> };
  expect(retry.messages.at(-1)?.role).toBe("user");
});

it("aborts a hanging conversation provider, then completes with the fallback", async () => {
  vi.useFakeTimers();
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  let firstSignal: AbortSignal | undefined;
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (!firstSignal) {
      firstSignal = init?.signal ?? undefined;
      return await new Promise<Response>(() => {});
    }
    return completion({ content: null, tool_calls: [toolCall("respond", reply)] });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = conversationToolOutput(replySchema, [{ role: "user", content: "Help" }], [], { model: "generalConversation" });
  await vi.advanceTimersByTimeAsync(30_000);
  await expect(pending).resolves.toEqual(reply);
  expect(firstSignal?.aborted).toBe(true);
  expect(JSON.parse(String(fetch.mock.calls[0][1]?.body)).model).toBe("google/gemini-4-hydrogen");
  expect(JSON.parse(String(fetch.mock.calls[1][1]?.body)).model).toBe("google/gemini-4-neon");
});

it("bounds the whole turn including slow tools and stops processing after timeout", async () => {
  vi.useFakeTimers();
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  let finishTool: (value: unknown) => void = () => {};
  const execute = vi.fn(() => new Promise((resolve) => { finishTool = resolve; }));
  const fetch = vi.fn(async () => completion({ content: null, tool_calls: [toolCall("offer", {})] }));
  vi.stubGlobal("fetch", fetch);
  const pending = conversationToolOutput(replySchema, [{ role: "user", content: "Help" }], [
    { name: "offer", description: "Offer", schema: z.object({}), execute },
  ], { model: "generalConversation", timeoutMs: 100 });
  const rejected = expect(pending).rejects.toThrow("AI request timed out");
  await vi.advanceTimersByTimeAsync(100);
  await rejected;
  expect(execute).toHaveBeenCalledTimes(1);
  finishTool({ offered: "plan_proposal" });
  await vi.advanceTimersByTimeAsync(1000);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("simplifies nested Gemini decoding constraints while retaining full application validation", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const schema = z.object({
    minimum: z.string().min(2).max(10).regex(/^ok/),
    criteria: z.array(z.object({
      score: z.number().min(0).max(10).multipleOf(0.5),
      evidence: z.string().min(1).max(200).describe("Evidence ".repeat(100)),
      date: z.iso.datetime().nullable(),
      kind: z.enum(["worked", "try_again"]),
    })).min(1).max(24),
  });
  const valid = { minimum: "okay", criteria: [{ score: 5, evidence: "Said ciao", date: null, kind: "worked" }] };
  const fetch = vi.fn<(input: unknown, init?: RequestInit) => Promise<Response>>(async () => completion({ content: JSON.stringify(valid) }));
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(schema, "Review", { model: "roleplayReviewer", name: "review" })).resolves.toEqual(valid);
  const sent = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)).response_format.json_schema.schema;
  expect(sent).toMatchObject({
    type: "object", required: ["minimum", "criteria"], additionalProperties: false,
    properties: { minimum: { type: "string" }, criteria: { type: "array", items: {
      additionalProperties: false, properties: { kind: { enum: ["worked", "try_again"] } },
    } } },
  });
  expect(JSON.stringify(sent)).not.toMatch(/"(minLength|maxLength|minItems|maxItems|maximum|multipleOf|pattern|format|description)":/);
  expect(sent.properties.criteria.items.properties.score).toEqual({ type: "number" });
  fetch.mockImplementation(async () => completion({ content: JSON.stringify({ ...valid, criteria: [{ ...valid.criteria[0], score: 11 }] }) }));
  await expect(structuredOutput(schema, "Review", { model: "roleplayReviewer", name: "review" })).rejects.toThrow("invalid structured output");
});

it("recovers a Google schema-state rejection using JSON mode and still rejects invalid output", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  let validOutput = true;
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    if (body.response_format.type === "json_schema") return new Response(JSON.stringify({
      error: { code: 400, message: "Provider returned error", metadata: { raw: "The specified schema produces a constraint that has too many states for serving" } },
    }), { status: 400 });
    expect(body.messages[0].content).toContain('"minLength":1');
    return completion({ content: JSON.stringify(validOutput ? reply : { ...reply, message: "" }) });
  });
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(replySchema, "Reply", { model: "sceneDescriptionCoach", name: "reply" })).resolves.toEqual(reply);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(fetch.mock.calls[1][1]?.body)).response_format).toEqual({ type: "json_object" });
  validOutput = false;
  await expect(structuredOutput(replySchema, "Reply", { model: "sceneDescriptionCoach", name: "reply" })).rejects.toThrow("invalid structured output");
});


it("completes inspect, a slow Plan draft and respond within the turn budget without replaying effects", async () => {
  vi.useFakeTimers();
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
  const requests: Record<string, unknown>[] = [];
  const execute = vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40_000));
    return { offered: "plan_proposal", title: "Four days in Rome" };
  });
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    requests.push(body);
    await new Promise((resolve) => setTimeout(resolve, 25_000));
    return completion({ content: null, tool_calls: [
      requests.length === 1 ? toolCall("inspect", { view: "plan" })
        : requests.length === 2 ? toolCall("offer", { kind: "plan", change: "Four days, cafés and restaurants in Rome" })
          : toolCall("respond", reply),
    ] });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = conversationToolOutput(replySchema, [{ role: "user", content: "Propose a four-day Plan I can save" }], [
    { name: "inspect", description: "Inspect", schema: z.object({ view: z.literal("plan") }), execute: async () => ({ revision: 1 }) },
    { name: "offer", description: "Offer", schema: z.object({ kind: z.literal("plan"), change: z.string().max(500) }), execute },
  ], { model: "generalConversation" });
  await vi.advanceTimersByTimeAsync(115_000);
  await expect(pending).resolves.toEqual(reply);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(requests.map((request) => request.model)).toEqual(Array(3).fill("google/gemini-4-hydrogen"));
});
