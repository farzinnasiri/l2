import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");
const START = Date.UTC(2026, 0, 1, 12);
const DAY = 86_400_000;
const appearance = {
  kind: "buddy" as const, name: "Ada", gender: "woman" as const, personality: "Curious",
  context: "friends" as const, expression: "happy" as const, look: "rose" as const,
  ringLook: null, innerLook: null, hair: "none" as const, hairColor: "brown" as const,
  accessory: "none" as const,
};

afterEach(() => vi.useRealTimers());

async function fixture() {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      role: "learner", tokenIdentifier: "test|partners", clerkUserId: "partners",
      createdAt: START, updatedAt: START,
    });
    const italian = await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", createdAt: START, updatedAt: START,
    });
    const spanish = await ctx.db.insert("learningProfiles", {
      userId, language: "es", setupStatus: "completed", createdAt: START, updatedAt: START,
    });
    return { italian, spanish };
  });
  const learner = t.withIdentity({ tokenIdentifier: "test|partners", subject: "partners" });
  return { t, learner, ...ids };
}

async function activeDay(t: Awaited<ReturnType<typeof fixture>>["t"], learningProfileId: Awaited<ReturnType<typeof fixture>>["italian"], day: number) {
  const at = START + day * DAY;
  await t.run(async (ctx) => ctx.db.insert("activityEvidence", {
    learningProfileId, language: "it", localDate: new Date(at).toISOString().slice(0, 10),
    timeZone: "UTC", family: "production", launchKind: "roleplay", sourceKind: "roleplay_session",
    sourceId: `session:${day}`, credits: 1, occurredAt: at, attribution: "unplanned", createdAt: at,
  }));
}

describe("Partner slots", () => {
  it("opens one immediately, then requires 30 calendar days and 10 distinct active days in each window across languages", async () => {
    const { t, learner, italian, spanish } = await fixture();
    const first = await learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "one", timeZone: "UTC", values: appearance,
    });
    expect(first.kind).toBe("buddy");
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: spanish, requestId: "duplicate", timeZone: "UTC", values: appearance,
    })).rejects.toThrow("locked or already used");

    for (let day = 1; day <= 9; day++) await activeDay(t, italian, day);
    await activeDay(t, spanish, 9);
    vi.setSystemTime(START + 31 * DAY);
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: spanish, requestId: "too-early", timeZone: "UTC", values: { ...appearance, kind: "romantic" },
    })).rejects.toThrow("locked or already used");
    await activeDay(t, italian, 10);
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: spanish, requestId: "duplicate-unlocked", timeZone: "UTC", values: appearance,
    })).rejects.toThrow("locked or already used");
    const second = await learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: spanish, requestId: "two", timeZone: "UTC", values: { ...appearance, kind: "romantic" },
    });
    expect(second.language).toBe("es");

    vi.setSystemTime(START + 61 * DAY);
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "prior-activity", timeZone: "UTC", values: { ...appearance, kind: "colleague" },
    })).rejects.toThrow("locked or already used");

    for (let day = 32; day <= 41; day++) await activeDay(t, italian, day);
    vi.setSystemTime(START + 60 * DAY);
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "still-early", timeZone: "UTC", values: { ...appearance, kind: "colleague" },
    })).rejects.toThrow("locked or already used");
    vi.setSystemTime(START + 61 * DAY);
    await learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "three", timeZone: "UTC", values: { ...appearance, kind: "colleague" },
    });
    const partners = await t.run(async (ctx) => ctx.db.query("partners").collect());
    expect(partners).toHaveLength(3);
    await expect(learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "four", timeZone: "UTC", values: appearance,
    })).rejects.toThrow("locked or already used");
    const list = await learner.query(api.domains.practice_partners.interface.list, { learningProfileId: italian });
    expect(list.unlocked).toBe(false);
    expect(list.remainingKinds).toEqual([]);
  });

  it("keeps a permanent creation slot reserved while setup fails and permits retry by request id", async () => {
    const { learner, italian } = await fixture();
    const args = { learningProfileId: italian, requestId: "retry", timeZone: "UTC", values: appearance };
    const first = await learner.mutation(internal.domains.practice_partners.interface.reserve, args);
    await learner.mutation(internal.domains.practice_partners.interface.failSetup, { partnerId: first._id, requestId: "retry" });
    const retried = await learner.mutation(internal.domains.practice_partners.interface.reserve, args);
    expect(retried._id).toBe(first._id);
    expect(retried.status).toBe("failed");
    expect(retried.personalityProfile).toEqual(first.personalityProfile);
    const resumed = await learner.mutation(internal.domains.practice_partners.interface.advanceSetup, {
      partnerId: first._id, requestId: "retry", step: "generating",
    });
    expect(resumed.personalityProfile).toEqual(first.personalityProfile);
  });

  it("keeps the established person and conversation when only their appearance is edited", async () => {
    const { t, learner, italian } = await fixture();
    const partner = await learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "appearance-edit", timeZone: "UTC", values: appearance,
    });
    const persona = { backstory: "Ada is 32 and repairs musical instruments in Turin.",
      textingStyle: "Brief, dry jokes and occasional 🙃.", opener: "Ehi, com'è andata?" };
    await learner.mutation(internal.domains.practice_partners.interface.finishSetup, {
      partnerId: partner._id, requestId: "appearance-edit", ...persona,
    });
    const before = await t.run(async (ctx) => ctx.db.query("partnerMessages").collect());
    await learner.action(api.domains.practice_partners.actions_interface.edit, {
      partnerId: partner._id, values: { ...appearance, hair: "woman-long-waves", hairColor: "black" },
    });
    const after = await t.run(async (ctx) => ({
      partner: await ctx.db.get(partner._id), messages: await ctx.db.query("partnerMessages").collect(),
    }));
    expect(after.partner).toMatchObject({ ...persona, hair: "woman-long-waves", hairColor: "black" });
    expect(after.partner?.personalityProfile).toEqual(partner.personalityProfile);
    expect(after.messages).toEqual(before);
  });

  it("stores one conversation and one reply for a retried turn, and rejects another learner", async () => {
    const { t, learner, italian } = await fixture();
    const partner = await learner.mutation(internal.domains.practice_partners.interface.reserve, {
      learningProfileId: italian, requestId: "conversation", timeZone: "UTC", values: appearance,
    });
    await learner.mutation(internal.domains.practice_partners.interface.finishSetup, {
      partnerId: partner._id, requestId: "conversation", backstory: "Works in a bookshop.",
      textingStyle: "Short friendly texts.", opener: "Ciao!",
    });
    const args = { partnerId: partner._id, clientTurnId: "turn-1", content: "Come va?" };
    expect((await learner.mutation(internal.domains.practice_partners.interface.beginTurn, args)).status).toBe("reserved");
    expect((await learner.mutation(internal.domains.practice_partners.interface.beginTurn, args)).status).toBe("reserved");
    await learner.mutation(internal.domains.practice_partners.interface.finishTurn, {
      partnerId: partner._id, clientTurnId: "turn-1", content: "Bene, grazie!",
    });
    expect((await learner.mutation(internal.domains.practice_partners.interface.beginTurn, args)).status).toBe("done");
    const messages = await t.run(async (ctx) => ctx.db.query("partnerMessages").collect());
    expect(messages.map((message) => message.content)).toEqual(["Ciao!", "Come va?", "Bene, grazie!"]);
    const stranger = t.withIdentity({ tokenIdentifier: "test|stranger", subject: "stranger" });
    await expect(stranger.mutation(internal.domains.practice_partners.interface.beginTurn, args)).rejects.toThrow();
  });
});
