import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { STANDARD_AI_MODEL_POLICY } from "./models";
import { conversationToolOutput, structuredOutput } from "./service";

const replySchema = z.object({ message: z.string().min(1), expression: z.string().nullable() });
const reply = { message: "Parlami della foto.", expression: null };
const primaryModel = STANDARD_AI_MODEL_POLICY.workloads.generalConversation.model;
const fallbackModel = STANDARD_AI_MODEL_POLICY.workloadFallbacks.generalConversation.model;

const completion = (message: Record<string, unknown>, model = fallbackModel) => new Response(JSON.stringify({
  id: "gen-runtime", object: "chat.completion", created: 0, model,
  choices: [{ index: 0, finish_reason: message.tool_calls ? "tool_calls" : "stop", message: { role: "assistant", ...message } }],
  usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
}), { headers: { "content-type": "application/json" } });

const toolCall = (name: string, args: unknown, id = "call-1") =>
  ({ id, type: "function", function: { name, arguments: JSON.stringify(args) } });

beforeEach(() => vi.stubEnv("OPENROUTER_API_KEY", "test-key"));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });

it("aborts a stalled structured response body and tries the fallback", async () => {
  vi.useFakeTimers();
  let firstSignal: AbortSignal | undefined;
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (!firstSignal) { firstSignal = init?.signal ?? undefined; return { ok: true, json: () => new Promise(() => {}) }; }
    return completion({ content: JSON.stringify(reply) });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = structuredOutput(replySchema, "Reply", { model: "readingCoach", name: "scene_description_coach_turn", timeoutMs: 100 });
  await vi.advanceTimersByTimeAsync(100);
  await expect(pending).resolves.toEqual(reply);
  expect(firstSignal?.aborted).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("repairs an invalid respond after a rejected effect and asks for respond as a user turn", async () => {
  const execute = vi.fn(async () => ({ error: "No candidate" }));
  const fetch = vi.fn()
    .mockResolvedValueOnce(completion({ content: null, tool_calls: [toolCall("offer", {}, "offer"), toolCall("respond", { message: "Saved", expression: null }, "respond")] }))
    .mockResolvedValueOnce(completion({ content: "Oh dio, davvero?" }))
    .mockResolvedValueOnce(completion({ content: null, tool_calls: [toolCall("respond", reply)] }));
  vi.stubGlobal("fetch", fetch);
  await expect(conversationToolOutput(replySchema, [{ role: "user", content: "Help" }], [
    { name: "offer", description: "Offer", schema: z.object({}), execute },
  ], { model: "generalConversation" })).resolves.toEqual(reply);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(JSON.parse(String(fetch.mock.calls[1][1].body)).messages.filter((m: { role: string }) => m.role === "tool"))
    .toEqual(expect.arrayContaining([expect.objectContaining({ tool_call_id: "respond", content: expect.stringContaining("required tool failed") })]));
  expect(JSON.parse(String(fetch.mock.calls[2][1].body)).messages.at(-1)?.role).toBe("user");
});

it("aborts a hanging conversation provider and completes with the fallback", async () => {
  vi.useFakeTimers();
  let firstSignal: AbortSignal | undefined;
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    if (!firstSignal) { firstSignal = init?.signal ?? undefined; return await new Promise<Response>(() => {}); }
    return completion({ content: null, tool_calls: [toolCall("respond", reply)] });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = conversationToolOutput(replySchema, [{ role: "user", content: "Help" }], [], { model: "generalConversation" });
  await vi.advanceTimersByTimeAsync(30_000);
  await expect(pending).resolves.toEqual(reply);
  expect(firstSignal?.aborted).toBe(true);
  expect(fetch.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).model)).toEqual([primaryModel, fallbackModel]);
});

it("bounds the whole turn including slow tools and stops processing after timeout", async () => {
  vi.useFakeTimers();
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
  finishTool({ offered: "plan_proposal" });
  await vi.advanceTimersByTimeAsync(1000);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("completes slow tool steps within the turn budget without replaying effects", async () => {
  vi.useFakeTimers();
  const models: string[] = [];
  const execute = vi.fn(async () => { await new Promise((r) => setTimeout(r, 40_000)); return { offered: "plan_proposal" }; });
  const fetch = vi.fn(async (_input: unknown, init?: RequestInit) => {
    models.push(JSON.parse(String(init?.body)).model);
    await new Promise((r) => setTimeout(r, 25_000));
    return completion({ content: null, tool_calls: [
      models.length === 1 ? toolCall("inspect", { view: "plan" })
        : models.length === 2 ? toolCall("offer", { kind: "plan", change: "Four days in Rome" })
          : toolCall("respond", reply),
    ] });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = conversationToolOutput(replySchema, [{ role: "user", content: "Propose a Plan" }], [
    { name: "inspect", description: "Inspect", schema: z.object({ view: z.literal("plan") }), execute: async () => ({ revision: 1 }) },
    { name: "offer", description: "Offer", schema: z.object({ kind: z.literal("plan"), change: z.string().max(500) }), execute },
  ], { model: "generalConversation" });
  await vi.advanceTimersByTimeAsync(115_000);
  await expect(pending).resolves.toEqual(reply);
  expect(execute).toHaveBeenCalledTimes(1);
  expect(models).toEqual(Array(3).fill(primaryModel));
});

it("strips Gemini decoding constraints while enforcing Zod validation, and recovers schema-state errors via JSON mode", async () => {
  const schema = z.object({
    minimum: z.string().min(2).max(10).regex(/^ok/),
    criteria: z.array(z.object({
      score: z.number().min(0).max(10).multipleOf(0.5),
      evidence: z.string().min(1).max(200).describe("Evidence ".repeat(50)),
      kind: z.enum(["worked", "try_again"]),
    })).min(1).max(24),
  });
  const valid = { minimum: "okay", criteria: [{ score: 5, evidence: "Said ciao", kind: "worked" }] };
  const fetch = vi.fn<typeof globalThis.fetch>(async () => completion({ content: JSON.stringify(valid) }));
  vi.stubGlobal("fetch", fetch);
  await expect(structuredOutput(schema, "Review", { model: "roleplayReviewer", name: "review" })).resolves.toEqual(valid);
  const sent = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)).response_format.json_schema.schema;
  expect(JSON.stringify(sent)).not.toMatch(/"(minLength|maxLength|minItems|maxItems|maximum|multipleOf|pattern|format|description)":/);
  fetch.mockImplementation(async () => completion({ content: JSON.stringify({ ...valid, criteria: [{ ...valid.criteria[0], score: 11 }] }) }));
  await expect(structuredOutput(schema, "Review", { model: "roleplayReviewer", name: "review" })).rejects.toThrow("invalid structured output");

  let validOutput = true;
  fetch.mockImplementation(async (_input: unknown, init?: RequestInit) => {
    if (JSON.parse(String(init?.body)).response_format.type === "json_schema") {
      return new Response(JSON.stringify({
        error: { code: 400, message: "Provider returned error", metadata: { raw: "The specified schema produces a constraint that has too many states for serving" } },
      }), { status: 400 });
    }
    return completion({ content: JSON.stringify(validOutput ? reply : { ...reply, message: "" }) });
  });
  await expect(structuredOutput(replySchema, "Reply", { model: "readingCoach", name: "reply" })).resolves.toEqual(reply);
  expect(JSON.parse(String(fetch.mock.lastCall?.[1]?.body)).response_format).toEqual({ type: "json_object" });
  validOutput = false;
  await expect(structuredOutput(replySchema, "Reply", { model: "readingCoach", name: "reply" })).rejects.toThrow("invalid structured output");
});
