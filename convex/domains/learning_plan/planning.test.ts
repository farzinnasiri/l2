/// <reference types="vite/client" />
import type { FunctionArgs } from "convex/server";
import { convexTest } from "convex-test";
import { describe, expect, it, vi, afterEach } from "vitest";
import schema from "../../schema";
import { api, internal } from "../../_generated/api";
import { structuredOutput } from "../../platform/ai/service";
import { coordinatedPlan, planningReply } from "./planning.fixture";
import {
  captureSelectedPlanningGoals,
  validatePlanningReply,
  plannedWeeklyMinutes,
  preserveCapturedPlanningGoals,
} from "../../../src/domains/learning-plan/planning-draft";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));

const modules = import.meta.glob("/convex/**/*.*s");
const planning = api.domains.learning_plan.planning_interface;
const claimTurn = internal.domains.learning_plan.planning_interface.claimTurn;
const releaseTurn =
  internal.domains.learning_plan.planning_interface.releaseTurn;
const finishTurn = internal.domains.learning_plan.planning_interface.finishTurn;

async function account() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-09-05T10:00:00Z"));
  const t = convexTest(schema, modules);
  const identity = { subject: "planner", tokenIdentifier: "test|planner" };
  const learningProfileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 2,
      desiredLanguageSelf: { contexts: ["work"], qualities: ["curious"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  });
  return { t, learner: t.withIdentity(identity), learningProfileId };
}

async function saveTurn(
  learner: Awaited<ReturnType<typeof account>>["learner"],
  args: Omit<FunctionArgs<typeof finishTurn>, "token">,
) {
  const token = crypto.randomUUID();
  const saved = await learner.mutation(claimTurn, {
    learningProfileId: args.learningProfileId,
    expectedRevision: args.expectedRevision,
    requestId: args.requestId,
    token,
    reportedGoalId: args.reportedGoalId,
    reportedCommitmentId: args.reportedCommitmentId,
  });
  if (saved) return saved;
  try {
    return await learner.mutation(finishTurn, { ...args, token });
  } finally {
    await learner.mutation(releaseTurn, {
      learningProfileId: args.learningProfileId,
      token,
    });
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Coordinated learning goals", () => {
  it("keeps all goals and shared time through proposal, agreement, and rebalancing", async () => {
    const { learner, learningProfileId } = await account();
    const propose = (revision: number, id: string, reply = planningReply()) =>
      saveTurn(learner, {
        learningProfileId,
        expectedRevision: revision,
        requestId: id,
        content: "Work, friends and films. I have one hour a week.",
        reply,
      });
    await propose(0, "capture", planningReply(null));
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).agreement
        ?.reply.understanding.goals,
    ).toHaveLength(3);
    await propose(1, "first");
    let saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    const summary = await learner.query(planning.get, { learningProfileId, includeConversation: false });
    expect(summary).toEqual({ ...saved, turns: [] });
    expect(saved.turns).toHaveLength(2);
    expect(await learner.query(planning.get, { learningProfileId })).toEqual(saved);
    expect(saved.agreement?.agreed).toBeNull();
    expect(
      saved.agreement?.reply.understanding.goals.map((goal) => goal.id),
    ).toEqual(["work", "friends", "films"]);
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 2,
    });
    expect(
      await learner.query(planning.planHistory, { learningProfileId }),
    ).toMatchObject([{ plan: { title: coordinatedPlan().title } }]);
    const revised = coordinatedPlan();
    revised.weeklyMinutes = 30;
    revised.activities[0].minutes = 10;
    revised.goals.push({
      id: "travel",
      title: "Travel independently",
      priority: "waiting",
      reason: "Keep this without adding work until the presentation is over",
      targetDate: null,
      proof: "Handle a changed train booking without translation",
      revisitWhen: "After the presentation",
    });
    await propose(3, "rebalance", planningReply(revised));
    saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(saved.agreement?.agreed?.weeklyMinutes).toBe(60);
    expect(saved.agreement?.proposal?.weeklyMinutes).toBe(30);
    await expect(
      learner.mutation(planning.agree, {
        learningProfileId,
        expectedRevision: 3,
      }),
    ).rejects.toThrow("PLANNING_REVISION_CONFLICT");
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 4,
    });
    saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(saved.agreement?.agreed?.goals).toHaveLength(4);
    expect(plannedWeeklyMinutes(saved.agreement!.agreed!)).toBe(30);
    expect(
      await learner.query(planning.planHistory, { learningProfileId }),
    ).toHaveLength(2);
    await expect(propose(0, "stale")).rejects.toThrow(
      "PLANNING_REVISION_CONFLICT",
    );
    await propose(0, "first"); // Retried delivery cannot duplicate a turn or roll back the plan.
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).turns,
    ).toHaveLength(3);
  });

  it("saves date edits on the proposal, rejects stale or invalid edits, and activates only on confirmation", async () => {
    const { learner, t, learningProfileId } = await account();
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 0,
      requestId: "dates",
      content: "My goals",
      reply: planningReply(),
    });
    const edit = {
      learningProfileId,
      expectedRevision: 1,
      goalId: "work",
      targetDate: "2026-10-02",
    };
    await learner.mutation(planning.changeDate, edit);
    let saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(
      saved.agreement?.proposal?.goals.find((goal) => goal.id === "work")
        ?.targetDate,
    ).toBe("2026-10-02");
    expect(saved.agreement?.agreed).toBeNull();
    await expect(learner.mutation(planning.changeDate, edit)).rejects.toThrow(
      "PLANNING_REVISION_CONFLICT",
    );
    await expect(
      learner.mutation(planning.changeDate, {
        ...edit,
        expectedRevision: 2,
        targetDate: "2026-02-30",
      }),
    ).rejects.toThrow("calendar date");
    await expect(
      learner.mutation(planning.changeDate, {
        ...edit,
        expectedRevision: 2,
        targetDate: "2026-09-19",
      }),
    ).rejects.toThrow("after its goal date");
    await expect(
      learner.mutation(planning.changeDate, {
        ...edit,
        expectedRevision: 2,
        goalId: "missing",
      }),
    ).rejects.toThrow("current proposal");
    await expect(
      t
        .withIdentity({ subject: "stranger", tokenIdentifier: "test|stranger" })
        .mutation(planning.changeDate, { ...edit, expectedRevision: 2 }),
    ).rejects.toThrow();
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 2,
    });
    saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(
      saved.agreement?.agreed?.goals.find((goal) => goal.id === "work")
        ?.targetDate,
    ).toBe("2026-10-02");
    expect(saved.agreement?.proposal).toBeNull();
  });

  it("records a report only for the selected owned goal without changing learning evidence or the agreed plan", async () => {
    const { t, learner, learningProfileId } = await account();
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 0,
      requestId: "first",
      content: "My goals",
      reply: planningReply(),
    });
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 1,
    });
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 2,
      requestId: "attempt",
      content: "I answered one question, but froze on the next.",
      reportedGoalId: "work",
      reportedCommitmentId: "answer-live-question",
      reply: planningReply(null),
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        tokenIdentifier: "test|stranger",
        clerkUserId: "stranger",
        role: "learner",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      expect((await ctx.db.get(learningProfileId))?.proficiency).toBe(2);
      expect(await ctx.db.query("activityEvidence").take(1)).toHaveLength(0);
    });
    const saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(saved.attempts).toMatchObject([
      {
        goalId: "work",
        commitmentId: "answer-live-question",
        commitmentTitle:
          "Ask a colleague for one unprepared presentation question",
        proof: coordinatedPlan().goals[0].proof,
        report: "I answered one question, but froze on the next.",
      },
    ]);
    expect(saved.turns.at(-1)).toMatchObject({
      reportedGoalId: "work",
      reportedCommitmentId: "answer-live-question",
    });
    expect(saved.agreement?.agreed).toEqual(coordinatedPlan());
    expect(saved.agreement?.proposal).toBeNull();
    await expect(
      t
        .withIdentity({ subject: "stranger", tokenIdentifier: "test|stranger" })
        .query(planning.get, { learningProfileId, includeConversation: true }),
    ).rejects.toThrow();
    await expect(
      t
        .withIdentity({ subject: "stranger", tokenIdentifier: "test|stranger" })
        .mutation(planning.agree, { learningProfileId, expectedRevision: 3 }),
    ).rejects.toThrow();
    await expect(
      saveTurn(learner, {
        learningProfileId,
        expectedRevision: 3,
        requestId: "wrong-goal",
        content: "Done",
        reportedGoalId: "foreign",
        reply: planningReply(null),
      }),
    ).rejects.toThrow();
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).attempts,
    ).toHaveLength(1);
  });

  it("starts a fresh conversation while preserving active goals until replacement is confirmed", async () => {
    const { t, learner, learningProfileId } = await account();
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 0,
      requestId: "original",
      content: "My goals",
      reply: planningReply(),
    });
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 1,
    });
    await learner.mutation(planning.restart, {
      learningProfileId,
      expectedRevision: 2,
    });
    const restarted = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(restarted.agreement?.agreed).toEqual(coordinatedPlan());
    expect(restarted.agreement?.proposal).toBeNull();
    expect(restarted.agreement?.reply.understanding.goals).toEqual([]);
    const history = await learner.query(planning.conversation, {
      learningProfileId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(history.page).toEqual([]);
    const previousHistory = await learner.query(
      planning.previousConversations,
      {
        learningProfileId,
        paginationOpts: { numItems: 20, cursor: null },
      },
    );
    expect(previousHistory.page.map((turn) => turn.requestId)).toEqual([
      "original",
    ]);
    await expect(
      saveTurn(learner, {
        learningProfileId,
        expectedRevision: 2,
        requestId: "stale",
        content: "Old reply",
        reply: planningReply(),
      }),
    ).rejects.toThrow("PLANNING_REVISION_CONFLICT");
    const replacement = planningReply();
    replacement.plan!.title = "A new direction";
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 3,
      requestId: "new",
      content: "Start again",
      reply: replacement,
    });
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).agreement
        ?.agreed,
    ).toEqual(coordinatedPlan());
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 4,
    });
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).agreement
        ?.agreed?.title,
    ).toBe("A new direction");
    const newHistory = await learner.query(planning.conversation, {
      learningProfileId,
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(newHistory.page.map((turn) => turn.requestId)).toEqual(["new"]);
    expect(
      await t.run((ctx) => ctx.db.query("learningPlanTurns").collect()),
    ).toHaveLength(2);
  });

  it("counts a shared activity once but rejects excess time, dropped goals, and work assigned to waiting goals", () => {
    const reply = planningReply();
    expect(plannedWeeklyMinutes(reply.plan!)).toBe(60);
    expect(() => validatePlanningReply(reply)).not.toThrow();
    const tooMuch = planningReply();
    tooMuch.plan!.activities[0].weeklyAttempts = 4;
    expect(() => validatePlanningReply(tooMuch)).toThrow(
      "shared weekly time budget",
    );
    const dropped = planningReply();
    dropped.understanding.goals.pop();
    dropped.plan!.goals.pop();
    expect(() =>
      validatePlanningReply(dropped, ["work", "friends", "films"]),
    ).toThrow("Every saved goal");
    const waiting = planningReply();
    waiting.plan!.activities[0].goalIds.push("films");
    expect(() => validatePlanningReply(waiting)).toThrow("active goals");
    const badGrouping = planningReply();
    badGrouping.plan!.goals[0].supportsGoalIds = ["missing"];
    expect(() => validatePlanningReply(badGrouping)).toThrow(
      "other saved goals",
    );
    const invalidCommitment = planningReply();
    invalidCommitment.plan!.commitments![0].targetDate = "2026-02-30";
    expect(() => validatePlanningReply(invalidCommitment)).toThrow(
      "valid calendar dates",
    );
    const waitingCommitment = planningReply();
    waitingCommitment.plan!.commitments!.push({
      ...waitingCommitment.plan!.commitments![1],
      id: "waiting-step",
      goalId: "films",
      targetDate: "2026-09-21",
    });
    expect(() => validatePlanningReply(waitingCommitment)).toThrow(
      "active goals",
    );
  });

  it("restores a captured goal omitted by a later generated reply before validation", () => {
    const capturedGoals = planningReply(null).understanding.goals;
    const generated = planningReply(null);
    generated.understanding.goals.pop();

    expect(() =>
      validatePlanningReply(
        generated,
        capturedGoals.map((goal) => goal.id),
      ),
    ).toThrow("Every saved goal");

    const repaired = preserveCapturedPlanningGoals(generated, capturedGoals);
    expect(() =>
      validatePlanningReply(
        repaired,
        capturedGoals.map((goal) => goal.id),
      ),
    ).not.toThrow();
    expect(repaired.understanding.goals).toEqual(capturedGoals);
    expect(repaired.plan).toBeNull();
  });

  it("uses opening selections as the exact authoritative goal list", () => {
    const generated = planningReply(null);
    generated.understanding.goals.push({
      id: "paraphrased",
      title: "Handle small everyday errands",
    });

    const captured = captureSelectedPlanningGoals(generated, [
      "Make friends who speak the language",
      "Get a package and order coffee",
      "Get a package and order coffee",
    ]);

    expect(captured.understanding.goals.map((goal) => goal.title)).toEqual([
      "Make friends who speak the language",
      "Get a package and order coffee",
    ]);
    expect(
      new Set(captured.understanding.goals.map((goal) => goal.id)).size,
    ).toBe(2);
    expect(captured.plan).toBeNull();
  });
  it("charges once for overlapping requests and replays a saved reply beyond the recent history window", async () => {
    const { t, learner, learningProfileId } = await account();
    const entered = Promise.withResolvers<void>();
    const generated = Promise.withResolvers<ReturnType<typeof planningReply>>();
    vi.mocked(structuredOutput).mockImplementationOnce(async () => {
      entered.resolve();
      return generated.promise;
    });
    const args = {
      learningProfileId,
      expectedRevision: 0,
      requestId: "overlap",
      content: "My goals",
    };
    const action =
      api.domains.learning_plan.plan_with_l2_actions_interface.sendDraftTurn;
    const first = learner.action(action, args);
    await entered.promise;
    await expect(learner.action(action, args)).rejects.toThrow(
      "PLANNING_TURN_IN_PROGRESS",
    );
    generated.resolve(planningReply());
    await first;
    for (let revision = 1; revision <= 11; revision++) {
      await saveTurn(learner, {
        ...args,
        expectedRevision: revision,
        requestId: `later-${revision}`,
        reply: planningReply(),
      });
    }
    await expect(learner.action(action, args)).resolves.toEqual(
      planningReply(),
    );
    expect(structuredOutput).toHaveBeenCalledTimes(1);
    await t.run(async (ctx) => {
      expect((await ctx.db.query("aiUsage").unique())?.count).toBe(1);
      expect(await ctx.db.query("learningPlanTurns").collect()).toHaveLength(
        12,
      );
      expect(await ctx.db.query("learningPlanTurnClaims").unique()).toBeNull();
    });
  });

  it("keeps the saved plan intact on an incomplete AI reply and releases the claim for a retry", async () => {
    const { t, learner, learningProfileId } = await account();
    await saveTurn(learner, {
      learningProfileId,
      expectedRevision: 0,
      requestId: "initial",
      content: "My goals",
      reply: planningReply(),
    });
    await learner.mutation(planning.agree, {
      learningProfileId,
      expectedRevision: 1,
    });
    const incomplete = planningReply();
    incomplete.plan!.goals = incomplete.plan!.goals.filter(
      (goal) => goal.id !== "work",
    );
    incomplete.plan!.activities[0].goalIds = ["friends"];
    incomplete.plan!.checkIn.goalId = "friends";
    vi.mocked(structuredOutput)
      .mockResolvedValueOnce(incomplete)
      .mockResolvedValueOnce(planningReply());
    const args = {
      learningProfileId,
      expectedRevision: 2,
      requestId: "retry",
      content: "Review my plan",
    };
    const action =
      api.domains.learning_plan.plan_with_l2_actions_interface.sendDraftTurn;
    await expect(learner.action(action, args)).rejects.toThrow(
      "omitted a saved goal",
    );
    const saved = await learner.query(planning.get, { learningProfileId, includeConversation: true });
    expect(saved.agreement?.agreed).toEqual(coordinatedPlan());
    expect(saved.agreement?.revision).toBe(2);
    expect(saved.turns).toHaveLength(1);
    expect(
      await t.run((ctx) => ctx.db.query("learningPlanTurnClaims").unique()),
    ).toBeNull();
    await learner.action(action, args);
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).agreement
        ?.revision,
    ).toBe(3);
  });

  it("recovers an abandoned claim without letting its worker save or release the replacement", async () => {
    const { t, learner, learningProfileId } = await account();
    const args = {
      learningProfileId,
      expectedRevision: 0,
      requestId: "abandoned",
    };
    await learner.mutation(claimTurn, { ...args, token: "old" });
    vi.setSystemTime(Date.now() + 16 * 60 * 1000);
    await learner.mutation(claimTurn, { ...args, token: "replacement" });
    await expect(
      learner.mutation(finishTurn, {
        ...args,
        token: "old",
        content: "Old reply",
        reply: planningReply(),
      }),
    ).rejects.toThrow("PLANNING_CLAIM_EXPIRED");
    await learner.mutation(releaseTurn, { learningProfileId, token: "old" });
    expect(
      (await t.run((ctx) => ctx.db.query("learningPlanTurnClaims").unique()))
        ?.token,
    ).toBe("replacement");
    await learner.mutation(finishTurn, {
      ...args,
      token: "replacement",
      content: "Current reply",
      reply: planningReply(),
    });
    expect(
      (await learner.query(planning.get, { learningProfileId, includeConversation: true })).turns,
    ).toHaveLength(1);
  });
});
