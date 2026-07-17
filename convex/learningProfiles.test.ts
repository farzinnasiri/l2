/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { defaultCoachSchedule } from "../src/constants/coach-availability";

const modules = import.meta.glob("./**/*.*s");

describe("language setup commitment", () => {
  it("starts each language uncommitted and commits it with completed setup", async () => {
    const t = convexTest(schema, modules);
    const asUser = t.withIdentity({
      tokenIdentifier: "test|commitment",
      subject: "commitment",
      email: "commitment@example.com",
    });

    const created = await asUser.mutation(api.learningProfiles.create, { language: "it" });
    expect(created).toMatchObject({
      setupStatus: "pending_setup",
      commitmentCompleted: false,
    });

    await asUser.mutation(api.learningProfiles.completeSetup, {
      learningProfileId: created!._id,
      proficiency: 2,
      domains: [],
      interests: [],
      persona: 1,
      learningGoals: [1],
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      coachSchedule: defaultCoachSchedule("flow", false),
    });

    const completed = await asUser.query(api.learningProfiles.get, {
      learningProfileId: created!._id,
    });
    expect(completed).toMatchObject({
      setupStatus: "completed",
      commitmentCompleted: true,
    });
  });
});
