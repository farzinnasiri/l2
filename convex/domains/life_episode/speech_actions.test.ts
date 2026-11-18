import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../../_generated/api";
import schema from "../../schema";
import { createCoachAccessFixture } from "../coach_access/access_claims.fixture";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

installDeterministicTestClock();
const modules = import.meta.glob("/convex/**/*.*s");
const args = { text: "Buongiorno! Cosa le do oggi?", voice: "Sulafat", language: "it", episodeId: "voice-test" };
const fetchSpeech = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", fetchSpeech); vi.stubEnv("OPENROUTER_API_KEY", "test-server-key"); fetchSpeech.mockReset(); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("life speech boundary", () => {
  it("refuses unauthenticated, incomplete and exhausted accounts before contacting the provider", async () => {
    const anonymous = convexTest(schema, modules);
    await expect(anonymous.action(api.domains.life_episode.speech_actions_interface.generateSpeech, args)).rejects.toThrow();
    const { t, learningProfileId } = await createCoachAccessFixture();
    await t.run(async ctx => { await ctx.db.patch(learningProfileId, { setupStatus: "pending_setup" }); });
    await expect(t.action(api.domains.life_episode.speech_actions_interface.generateSpeech, args)).rejects.toThrow("Complete this language setup");
    await t.run(async ctx => {
      await ctx.db.patch(learningProfileId, { setupStatus: "completed" });
      const profile = await ctx.db.get(learningProfileId);
      await ctx.db.insert("aiUsage", { userId: profile!.userId, date: new Date().toISOString().slice(0, 10), kind: "speech", count: 300, updatedAt: Date.now() });
    });
    await expect(t.action(api.domains.life_episode.speech_actions_interface.generateSpeech, args)).rejects.toThrow("AI_DAILY_LIMIT_REACHED");
    expect(fetchSpeech).not.toHaveBeenCalled();
  });

  it("encodes provider PCM as base64 MP3 through the authenticated action", async () => {
    const { t } = await createCoachAccessFixture();
    fetchSpeech.mockResolvedValueOnce(new Response("rate limited", { status: 429 })).mockResolvedValueOnce(new Response(new Uint8Array(4800), { headers: { "content-type": "audio/pcm", "x-generation-id": "generation-test" } }));
    const result = await t.action(api.domains.life_episode.speech_actions_interface.generateSpeech, args);
    const mp3 = Buffer.from(result, "base64");
    expect(mp3[0]).toBe(255); expect(mp3[1] & 224).toBe(224); // MP3 frame sync, not raw PCM or JSON.
    expect(fetchSpeech).toHaveBeenCalledWith("https://openrouter.ai/api/v1/audio/speech", expect.objectContaining({
      method: "POST", headers: expect.objectContaining({ Authorization: "Bearer test-server-key" }),
      body: JSON.stringify({ model: "google/gemini-3.8-flash-lite-tts", input: args.text, voice: args.voice, response_format: "pcm" }),
    }));
    expect(fetchSpeech).toHaveBeenCalledTimes(2);
  });

  it("rejects oversized input before spending and propagates provider failures for client fallback", async () => {
    const { t } = await createCoachAccessFixture();
    await expect(t.action(api.domains.life_episode.speech_actions_interface.generateSpeech, { ...args, text: "a".repeat(501) })).rejects.toThrow("too long");
    expect(fetchSpeech).not.toHaveBeenCalled();
    fetchSpeech.mockResolvedValue(new Response(JSON.stringify({ error: { message: "Insufficient credits" } }), { status: 402 }));
    await expect(t.action(api.domains.life_episode.speech_actions_interface.generateSpeech, args)).rejects.toThrow("402");
  });
});
