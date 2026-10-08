/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../../schema";
import { api, internal } from "../../_generated/api";
import type { ExamTaskResult } from "../../../src/domains/assessment/model";
import { calculateLevelReadiness } from "../learning_plan/level_readiness";

const modules = import.meta.glob("/convex/**/*.*s");
const publicExam = api.domains.assessment.interface;
const privateExam = internal.domains.assessment.interface;
const NOW = Date.UTC(2026, 9, 7, 12);
const WEEK = 7 * 86_400_000;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

async function learner(level: 0 | 1 | 2 = 0) {
  const t = convexTest(schema, modules);
  const tokenIdentifier = "test|examinations";
  const owner = t.withIdentity({ tokenIdentifier, subject: "examinations" });
  const profileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier,
      clerkUserId: "examinations",
      createdAt: NOW,
      updatedAt: NOW,
    });
    return await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: level,
      desiredLanguageSelf: { contexts: ["friendships"], qualities: ["warm"] },
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
  const id = await owner.mutation(privateExam.begin, {
    learningProfileId: profileId,
    timeZone: "Europe/Rome",
  });
  return { t, owner, profileId, id };
}

async function reviewed(
  fixture: Awaited<ReturnType<typeof learner>>,
  score: number | null,
) {
  const { t, owner, id } = fixture;
  await owner.mutation(publicExam.submit, { examinationId: id });
  const admitted = await t.query(privateExam.readPrivate, {
    examinationId: id,
  });
  const review = {
    results: admitted.examination.tasks.map((task): ExamTaskResult => ({
      taskId: task.id,
      section: task.section,
      level: task.level,
      score,
      feedback: "Reviewed",
      evidence: "",
      pronunciationAssessed: false as const,
    })),
    feedback: "Feedback",
    strengths: [],
    priorities: [],
  };
  await t.mutation(privateExam.complete, {
    examinationId: id,
    revision: admitted.examination.reviewRevision,
    review,
  });
  return { ...admitted, review };
}

describe("saved Italian examinations", () => {
  it("resumes one private task snapshot and rejects another learner's reads and writes", async () => {
    const { t, owner, profileId, id } = await learner();
    const first = await owner.query(publicExam.get, { examinationId: id });
    const gap = first.tasks.find((task) => task.kind === "gap")!;
    await owner.mutation(publicExam.saveResponse, {
      examinationId: id,
      taskId: gap.id,
      choices: [],
      text: "posso",
    });
    await owner.mutation(publicExam.move, {
      examinationId: id,
      taskIndex: 3,
      questionIndex: 0,
    });
    expect(
      await owner.mutation(privateExam.begin, {
        learningProfileId: profileId,
        timeZone: "Europe/Rome",
      }),
    ).toBe(id);
    const resumed = await owner.query(publicExam.get, { examinationId: id });
    expect(resumed).toMatchObject({
      taskIndex: 3,
      startingLevel: 0,
      responses: [{ taskId: gap.id, text: "posso" }],
    });
    expect(resumed.tasks).toEqual(first.tasks);
    expect(JSON.stringify(resumed.tasks)).not.toMatch(
      /answerIndex|sampleResponse/,
    );
    const other = t.withIdentity({ tokenIdentifier: "test|other" });
    await expect(
      other.query(publicExam.get, { examinationId: id }),
    ).rejects.toThrow();
    await expect(
      other.mutation(publicExam.saveResponse, {
        examinationId: id,
        taskId: gap.id,
        choices: [],
        text: "changed",
      }),
    ).rejects.toThrow();
    await expect(
      other.mutation(publicExam.submit, { examinationId: id }),
    ).rejects.toThrow();
    await expect(
      other.query(publicExam.history, {
        learningProfileId: profileId,
        paginationOpts: { numItems: 5, cursor: null },
      }),
    ).rejects.toThrow();
  });

  it("freezes submitted answers, applies promotion once without job auth, and unlocks at exactly seven days", async () => {
    const fixture = await learner();
    const { t, owner, profileId, id } = fixture;
    const { review, examination } = await reviewed(fixture, 90);
    const first = await owner.query(publicExam.get, { examinationId: id });
    expect(first.application).toMatchObject({
      applied: true,
      level: 1,
      progress: 20,
    });
    const profile = await t.run((ctx) => ctx.db.get(profileId));
    expect(profile?.proficiency).toBe(1);
    expect(profile?.examinationProgress).toMatchObject({
      level: 1,
      readiness: 20,
      evidenceReadiness: 0,
    });
    await t.mutation(privateExam.complete, {
      examinationId: id,
      revision: examination.reviewRevision,
      review,
    });
    await owner.mutation(publicExam.submit, { examinationId: id });
    expect(
      (await t.run((ctx) => ctx.db.get(profileId)))?.examinationProgress,
    ).toEqual(profile?.examinationProgress);
    await expect(
      owner.mutation(publicExam.saveResponse, {
        examinationId: id,
        taskId: first.tasks[0].id,
        choices: [],
        text: "changed",
      }),
    ).rejects.toThrow();
    vi.setSystemTime(NOW + WEEK - 1);
    await expect(
      owner.mutation(privateExam.begin, {
        learningProfileId: profileId,
        timeZone: "Europe/Rome",
      }),
    ).rejects.toThrow();
    vi.setSystemTime(NOW + WEEK);
    const next = await owner.mutation(privateExam.begin, {
      learningProfileId: profileId,
      timeZone: "Europe/Rome",
    });
    expect(next).not.toBe(id);
    expect(
      (await owner.query(publicExam.get, { examinationId: next }))
        .startingLevel,
    ).toBe(1);
    const history = await owner.query(publicExam.history, {
      learningProfileId: profileId,
      paginationOpts: { numItems: 5, cursor: null },
    });
    expect(history.page).toMatchObject([{ id, complete: true, score: 90 }]);
  });

  it("caps a poor result's decrease and persists either lower-level choice", async () => {
    for (const accept of [false, true]) {
      const fixture = await learner(2);
      const { t, owner, profileId, id } = fixture;
      await t.run((ctx) =>
        ctx.db.patch(profileId, {
          examinationProgress: {
            level: 2,
            readiness: 39,
            evidenceReadiness: 0,
            examinationId: id,
          },
        }),
      );
      await reviewed(fixture, 10);
      const result = await owner.query(publicExam.get, { examinationId: id });
      expect(result.application).toMatchObject({
        level: 2,
        progress: 34,
        lowerChoice: "pending",
      });
      expect(result.report?.progression.progressDelta).toBe(-5);
      await owner.mutation(publicExam.chooseLower, {
        examinationId: id,
        accept,
      });
      const chosen = await owner.query(publicExam.get, { examinationId: id });
      expect(chosen.application).toMatchObject(
        accept
          ? { level: 1, progress: 0, lowerChoice: "lowered" }
          : { level: 2, progress: 34, lowerChoice: "kept" },
      );
      await owner.mutation(publicExam.chooseLower, {
        examinationId: id,
        accept: !accept,
      });
      expect(
        (await owner.query(publicExam.get, { examinationId: id })).application,
      ).toEqual(chosen.application);
      expect((await t.run((ctx) => ctx.db.get(profileId)))?.proficiency).toBe(
        accept ? 1 : 2,
      );
    }
  });

  it("stores partial reports without altering proficiency and ignores stale reviews or subsequent profile edits", async () => {
    const fixture = await learner(1);
    const { t, owner, profileId, id } = fixture;
    const { review, examination } = await reviewed(fixture, null);
    expect(
      (await owner.query(publicExam.get, { examinationId: id })).application,
    ).toMatchObject({ applied: false, level: 1, reason: "incomplete" });
    expect(
      (await t.run((ctx) => ctx.db.get(profileId)))?.examinationProgress,
    ).toBeUndefined();
    await t.mutation(privateExam.failReview, {
      examinationId: id,
      revision: examination.reviewRevision,
      error: "Late timeout",
    });
    expect(
      (await owner.query(publicExam.get, { examinationId: id })).status,
    ).toBe("completed");
    vi.setSystemTime(NOW + WEEK);
    const next = await owner.mutation(privateExam.begin, {
      learningProfileId: profileId,
      timeZone: "Europe/Rome",
    });
    await owner.mutation(publicExam.submit, { examinationId: next });
    const admitted = await t.query(privateExam.readPrivate, {
      examinationId: next,
    });
    await t.mutation(privateExam.complete, {
      examinationId: next,
      revision: 0,
      review,
    });
    expect(
      (await owner.query(publicExam.get, { examinationId: next })).status,
    ).toBe("reviewing");
    await t.run((ctx) => ctx.db.patch(profileId, { proficiency: 2 }));
    await t.mutation(privateExam.complete, {
      examinationId: next,
      revision: admitted.examination.reviewRevision,
      review: {
        ...review,
        results: admitted.examination.tasks.map((task) => ({
          taskId: task.id,
          section: task.section,
          level: task.level,
          score: 95,
          feedback: "",
          evidence: "",
          pronunciationAssessed: false as const,
        })),
      },
    });
    expect(
      (await owner.query(publicExam.get, { examinationId: next })).application,
    ).toMatchObject({ applied: false, level: 2, reason: "profile_changed" });
  });

  it("preserves stored recordings across answer saves and enforces listening plays on the server", async () => {
    const { t, owner, id } = await learner();
    const sitting = await owner.query(publicExam.get, { examinationId: id });
    const speaking = sitting.tasks.find((task) => task.section === "speaking")!;
    const listening = sitting.tasks.find(
      (task) => task.section === "listening",
    )!;
    const storageId = await t.run((ctx) =>
      ctx.storage.store(new Blob(["recording"], { type: "audio/webm" })),
    );
    // convex-test stores Blob size and hash but omits the Content-Type that live storage records.
    await t.run(async (ctx) => {
      // @ts-expect-error Test-only metadata fixture for convex-test's incomplete storage implementation.
      await ctx.db.patch(storageId, { contentType: "audio/webm" });
    });
    await owner.mutation(privateExam.attachRecording, {
      examinationId: id,
      taskId: speaking.id,
      storageId,
      mimeType: "audio/webm",
      audioSeconds: 12,
    });
    await owner.mutation(publicExam.saveResponse, {
      examinationId: id,
      taskId: speaking.id,
      choices: [],
      text: "Fake typed speaking",
    });
    expect(
      (await owner.query(publicExam.get, { examinationId: id })).responses,
    ).toMatchObject([
      { taskId: speaking.id, text: "", audioStorageId: storageId },
    ]);
    for (let i = 0; i < 2; i++)
      await owner.mutation(privateExam.recordListening, {
        examinationId: id,
        taskId: listening.id,
        storageId,
      });
    await expect(
      owner.mutation(privateExam.recordListening, {
        examinationId: id,
        taskId: listening.id,
        storageId,
      }),
    ).rejects.toThrow();
    await owner.mutation(publicExam.saveResponse, {
      examinationId: id,
      taskId: listening.id,
      choices: [0, 1, 2],
      text: "",
    });
    expect(
      (await owner.query(publicExam.get, { examinationId: id })).responses.find(
        (response) => response.taskId === listening.id,
      )?.playbackCount,
    ).toBe(2);
  });
});

it("continues practice progress from the applied exam baseline instead of resetting it", () => {
  const evidence = {
    proficiencyLevel: 3,
    activeTermCount: 110,
    masteredTermCount: 45,
    completedReadingCount: 12,
    activeDaysLast14: 5,
  };
  const baseline = calculateLevelReadiness(evidence).readiness;
  const examinationProgress = {
    level: 3,
    readiness: 65,
    evidenceReadiness: baseline,
  };
  expect(
    calculateLevelReadiness({ ...evidence, examinationProgress }).readiness,
  ).toBe(65);
  const later = { ...evidence, activeTermCount: 220 };
  expect(
    calculateLevelReadiness({ ...later, examinationProgress }).readiness,
  ).toBe(65 + calculateLevelReadiness(later).readiness - baseline);
  expect(
    calculateLevelReadiness({
      ...evidence,
      examinationProgress: { ...examinationProgress, level: 2 },
    }).readiness,
  ).toBe(baseline);
});
