import { afterEach, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import { createTestAccount } from "../../platform/testing/account.fixture";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps both provider charges in the preparing learner's total even when the photo is rejected", async () => {
  const now = Date.parse("2026-12-20T09:00:00Z");
  const { t, learner, learningProfileId } = await createTestAccount({ now });
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(now);
  await learner.mutation(api.domains.zone.interface.prepare, { learningProfileId });
  const session = await t.run((ctx) => ctx.db.query("zoneSessions").unique());
  const photo = await t.run((ctx) => ctx.db.query("zonePhotos").unique());
  vi.stubEnv("OPENROUTER_API_KEY", "test");
  const responses = [
    { data: [{ b64_json: "YQ==" }], usage: { prompt_tokens: 60, completion_tokens: 1500, cost: 0.034 } },
    {
      id: "gen-check", model: "google/gemini-4-neon",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify({ detailVisible: false, hasText: true }) } }],
      usage: { prompt_tokens: 1200, completion_tokens: 100, total_tokens: 1300, cost: 0.008 },
    },
  ];
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(responses.shift())));
  const photoId = photo!._id;
  await t.action(internal.domains.zone.photo_actions.draw, { photoId, learningProfileId, sessionId: session!._id });
  expect(await t.run((ctx) => ctx.db.get(photoId))).toMatchObject({ status: "failed" });
  const summary = await learner.query(api.domains.identity.usage_costs_interface.summary, {});
  expect(summary.calls).toBe(2);
  expect(summary.totalUsd).toBeCloseTo(0.042, 6);
});
