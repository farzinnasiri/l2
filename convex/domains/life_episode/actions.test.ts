import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../_generated/api";
import { FEATURES } from "../../../src/constants/features";
import { createCoachAccessFixture } from "../coach_access/access_claims.fixture";
import { structuredOutput } from "../../platform/ai/service";
import { installDeterministicTestClock } from "../../platform/testing/test_clock.fixture";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
installDeterministicTestClock();
const generate = vi.mocked(structuredOutput);
const mutableFeatures = FEATURES as { CALENDAR_GATED_ACCESS_ENABLED: boolean };
const defaultCalendarGating = FEATURES.CALENDAR_GATED_ACCESS_ENABLED;
const reply = { npcLines: [{ speakerId: "rita", it: "Ecco qui.", en: "Here you go." }], learnerMove: "request", facts: ["item:pomodori"], proposedOutcome: null, npcMood: "warm", languageNote: null };
const turnArgs = { episodeId: "saturday-1", turnId: "turn-1", encounterId: "market" as const, beat: "shopping" as const, slowed: false, seed: 1, name: "Farzin", items: [], history: [], utterance: "Vorrei dei pomodori." };
beforeEach(() => {
  generate.mockReset();
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true;
});
afterEach(() => {
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = defaultCalendarGating;
});

describe("life episode AI boundary", () => {
  it("requires the owning Italian profile and role-play availability before contacting AI", async () => {
    const { t, learningProfileId } = await createCoachAccessFixture();
    await expect(t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId })).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
    const foreignProfileId = await t.run(async ctx => {
      const now = Date.now();
      const userId = await ctx.db.insert("users", { role: "learner", tokenIdentifier: "test|other", clerkUserId: "other", createdAt: now, updatedAt: now });
      return ctx.db.insert("learningProfiles", { userId, language: "it", setupStatus: "completed", createdAt: now, updatedAt: now });
    });
    await expect(t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId: foreignProfileId })).rejects.toThrow("Italian learning profile");
    await t.run(async ctx => { await ctx.db.patch(learningProfileId, { language: "fr" }); });
    await expect(t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId })).rejects.toThrow("Italian learning profile");
    expect(generate).not.toHaveBeenCalled();
  });

  it("filters model claims to this beat, charges the existing budget once, and refuses replayed turn IDs", async () => {
    const { t, learningProfileId } = await createCoachAccessFixture("admin");
    generate.mockResolvedValue({ ...reply, facts: ["item:pomodori", "item:diamonds"], proposedOutcome: "order_placed", npcLines: [...reply.npcLines, { speakerId: "chiara", it: "Ciao", en: "Hi" }] });
    const response = await t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId });
    expect(response.facts).toEqual(["item:pomodori"]);
    expect(response.proposedOutcome).toBeNull();
    expect(response.npcLines).toHaveLength(1);
    await expect(t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId })).rejects.toThrow("already handled");
    expect(generate).toHaveBeenCalledTimes(1);
    await t.run(async ctx => {
      expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 1 }]);
      expect(await ctx.db.query("coachAccessClaims").collect()).toMatchObject([{ capability: "life_episode_turn", status: "consumed" }]);
    });
  });

  it("releases a failed generation so retrying cannot consume a second budget turn", async () => {
    const { t, learningProfileId } = await createCoachAccessFixture("admin");
    generate.mockRejectedValueOnce(new Error("Provider unavailable")).mockResolvedValue(reply);
    await expect(t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId })).rejects.toThrow("Provider unavailable");
    await t.run(async ctx => {
      expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 0 }]);
      expect(await ctx.db.query("coachAccessClaims").collect()).toMatchObject([{ status: "released" }]);
    });
    await t.action(api.domains.life_episode.actions_interface.turn, { ...turnArgs, learningProfileId });
    await t.run(async ctx => { expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 1 }]); });
  });
});
