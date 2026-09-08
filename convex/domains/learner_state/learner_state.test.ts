import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { internal } from "../../_generated/api";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");
const DAY_MS = 86_400_000;

describe("learner state", () => {
  it("judges the same recent activity relative to the learner's stated rhythm", async () => {
    const t = convexTest(schema, modules);
    const now = Date.UTC(2026, 6, 28, 12);
    const profiles = await t.run(async (ctx) => {
      const createProfile = async (key: string, trainingRhythm: "pulse" | "immersion") => {
        const userId = await ctx.db.insert("users", {
          tokenIdentifier: `test|learner-state-${key}`,
          clerkUserId: `learner-state-${key}`,
          role: "learner",
          createdAt: now,
          updatedAt: now,
        });
        const learningProfileId = await ctx.db.insert("learningProfiles", {
          userId,
          language: "it",
          setupStatus: "completed",
          trainingRhythm,
          desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
          createdAt: now,
          updatedAt: now,
        });
        for (let daysAgo = 0; daysAgo < 4; daysAgo += 1) {
          await ctx.db.insert("practiceSessions", {
            learningProfileId,
            language: "it",
            mode: "smart",
            requestedSize: 10,
            termIds: [],
            completedTermIds: [],
            promotedTermIds: [],
            difficultTermIds: [],
            status: "completed",
            startedAt: now - daysAgo * DAY_MS - 15 * 60_000,
            completedAt: now - daysAgo * DAY_MS,
          });
        }
        return learningProfileId;
      };
      return {
        pulse: await createProfile("pulse", "pulse"),
        immersion: await createProfile("immersion", "immersion"),
      };
    });

    const [pulse, immersion] = await Promise.all([
      t.query(internal.domains.learner_state.interface.getSnapshot, {
        learningProfileId: profiles.pulse,
        presentationNow: now,
        timeZone: "UTC",
      }),
      t.query(internal.domains.learner_state.interface.getSnapshot, {
        learningProfileId: profiles.immersion,
        presentationNow: now,
        timeZone: "UTC",
      }),
    ]);

    expect(pulse.battery.score).toBe(immersion.battery.score);
    expect(pulse.momentum.level).toBe("above_baseline");
    expect(immersion.momentum.level).toBe("below_baseline");
    expect(pulse.baseline.expectedActiveDaysPer14).toBeLessThan(
      immersion.baseline.expectedActiveDaysPer14,
    );
  });
});
