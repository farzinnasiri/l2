/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import schema from "../../schema";
import { authoredChallengeByKey } from "../../../shared/challenges/packs";
import { addDays } from "../../../shared/challenges/lock_in";
import { agreementChallenge } from "./lock_in";
import { isFinalStep } from "../../../shared/challenges/model";
import {
  acceptProposal,
  declineProposal,
  endAgreement,
  extendAgreement,
  proposeChallenge,
  startChallengeAgreement,
} from "./agreement";

const modules = import.meta.glob("/convex/**/*.*s");
const now = Date.parse("2026-11-30T12:00:00Z");
const day = { localDate: "2026-11-30", timeZone: "Europe/Rome" };
const bar = authoredChallengeByKey("it_bar_restaurant")!;
const grammar = authoredChallengeByKey("it_grammar_basics")!;

async function fixture() {
  const t = convexTest(schema, modules);
  const learningProfileId = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|agreement", clerkUserId: "agreement", role: "learner", createdAt: now, updatedAt: now,
    });
    return await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", createdAt: now, updatedAt: now,
    });
  });
  return { t, learningProfileId };
}

it("accepts an L2 proposal once and snapshots its terms", async () => {
  const { t, learningProfileId } = await fixture();
  const agreement = await t.run(async (ctx) => {
    const revisionId = await proposeChallenge(ctx, { learningProfileId, challenge: bar, proposedBy: "l2", now, ...day });
    const accepted = await acceptProposal(ctx, { revisionId, challenge: bar, now, ...day });
    await expect(acceptProposal(ctx, { revisionId, challenge: bar, now, ...day })).rejects.toThrow("no longer open");
    return accepted;
  });
  expect(agreement).toMatchObject({
    status: "active",
    challengeKey: bar.challengeKey,
    terms: { startsOn: "2026-11-30", days: bar.days, timeZone: "Europe/Rome", extendable: true },
  });
  expect(agreement.terms.verification.stepKey).toBe(bar.steps.find(isFinalStep)?.stepKey);
  expect(await t.run((ctx) => ctx.db.get(agreement.revisionId))).toMatchObject({ status: "accepted", agreementId: agreement._id });
});

it("keeps one open proposal and lets the learner decline it", async () => {
  const { t, learningProfileId } = await fixture();
  const [first, second] = await t.run(async (ctx) => [
    await proposeChallenge(ctx, { learningProfileId, challenge: bar, proposedBy: "l2", now, ...day }),
    await proposeChallenge(ctx, { learningProfileId, challenge: grammar, proposedBy: "l2", now, ...day }),
  ]);
  await t.run((ctx) => declineProposal(ctx, second, now));
  expect(await t.run(async (ctx) => [(await ctx.db.get(first))?.status, (await ctx.db.get(second))?.status]))
    .toEqual(["withdrawn", "declined"]);
  expect(await t.run((ctx) => ctx.db.query("planAgreements").collect())).toEqual([]);
});

it("refuses a proposal whose base agreement changed, and a new agreement ends the old one", async () => {
  const { t, learningProfileId } = await fixture();
  await t.run(async (ctx) => {
    const stale = await proposeChallenge(ctx, { learningProfileId, challenge: grammar, proposedBy: "l2", now, ...day });
    const running = await startChallengeAgreement(ctx, { learningProfileId, challenge: bar, now, ...day });
    expect((await ctx.db.get(stale))?.status).toBe("withdrawn");
    const fresh = await proposeChallenge(ctx, { learningProfileId, challenge: grammar, proposedBy: "l2", now, ...day });
    await extendAgreement(ctx, running, now);
    await expect(acceptProposal(ctx, { revisionId: fresh, challenge: grammar, now, ...day })).rejects.toThrow("out of date");
    const rebased = await proposeChallenge(ctx, { learningProfileId, challenge: grammar, proposedBy: "l2", now, ...day });
    await acceptProposal(ctx, { revisionId: rebased, challenge: grammar, now, ...day });
    expect((await ctx.db.get(running._id))?.status).toBe("ended_by_learner");
  });
});

it("extends once as a new accepted revision on the same agreement", async () => {
  const { t, learningProfileId } = await fixture();
  await t.run(async (ctx) => {
    const agreement = await startChallengeAgreement(ctx, { learningProfileId, challenge: bar, now, ...day });
    const terms = await extendAgreement(ctx, agreement, now);
    expect(terms).toMatchObject({ deadline: addDays(agreement.terms.deadline, 3), extendable: false });
    const extended = (await ctx.db.get(agreement._id))!;
    expect(await ctx.db.get(extended.revisionId)).toMatchObject({ baseRevisionId: agreement.revisionId, status: "accepted" });
    await expect(extendAgreement(ctx, extended, now)).rejects.toThrow("already extended");
  });
});

it("judges a proposal against the running agreement whether or not its expiry was recorded yet", async () => {
  const { t, learningProfileId } = await fixture();
  await t.run(async (ctx) => {
    const old = await startChallengeAgreement(ctx, { learningProfileId, challenge: bar, now, ...day });
    const afterDeadline = Date.parse(`${addDays(old.terms.deadline, 2)}T12:00:00Z`);
    const later = { localDate: addDays(old.terms.deadline, 2), timeZone: day.timeZone };
    const before = await proposeChallenge(ctx, { learningProfileId, challenge: grammar, proposedBy: "l2", now: afterDeadline, ...later });
    await endAgreement(ctx, (await ctx.db.get(old._id))!, "deadline_passed", afterDeadline);
    await acceptProposal(ctx, { revisionId: before, challenge: grammar, now: afterDeadline, ...later });

    const next = (await ctx.db.query("planAgreements").withIndex("by_learningProfileId_and_status", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("status", "active")).unique())!;
    const pastNext = Date.parse(`${addDays(next.terms.deadline, 2)}T12:00:00Z`);
    const after = { localDate: addDays(next.terms.deadline, 2), timeZone: day.timeZone };
    const proposal = await proposeChallenge(ctx, { learningProfileId, challenge: bar, proposedBy: "l2", now: pastNext, ...after });
    const accepted = await acceptProposal(ctx, { revisionId: proposal, challenge: bar, now: pastNext, ...after });
    expect(accepted.status).toBe("active");
    expect((await ctx.db.get(next._id))?.status).toBe("deadline_passed");
  });
});

it("keeps running on the current edition when the agreement's edition is no longer published", async () => {
  const { t, learningProfileId } = await fixture();
  const resolved = await t.run(async (ctx) => {
    const agreement = await startChallengeAgreement(ctx, { learningProfileId, challenge: bar, now, ...day });
    await ctx.db.patch(agreement._id, { edition: bar.edition - 1 });
    return await agreementChallenge(ctx, (await ctx.db.get(agreement._id))!);
  });
  expect(resolved).toMatchObject({ challengeKey: bar.challengeKey, edition: bar.edition });
});

it("accepts the proposed terms, moved to the day of acceptance, rather than rebuilding them from the Challenge", async () => {
  const { t, learningProfileId } = await fixture();
  const agreement = await t.run(async (ctx) => {
    const revisionId = await proposeChallenge(ctx, { learningProfileId, challenge: bar, proposedBy: "l2", now, ...day });
    const revision = (await ctx.db.get(revisionId))!;
    await ctx.db.patch(revisionId, { terms: { ...revision.terms, dailyMinutes: 12, title: "Proposed title" } });
    return await acceptProposal(ctx, { revisionId, challenge: bar, now, localDate: "2026-12-02", timeZone: "Europe/Rome" });
  });
  expect(agreement.terms).toMatchObject({
    title: "Proposed title",
    dailyMinutes: 12,
    startsOn: "2026-12-02",
    deadline: addDays("2026-12-02", bar.days - 1),
  });
});

it("refuses an agreement that ended without an end time, and an accepted revision without its agreement", async () => {
  const { t, learningProfileId } = await fixture();
  await t.run(async (ctx) => {
    const agreement = await startChallengeAgreement(ctx, { learningProfileId, challenge: bar, now, ...day });
    await expect(ctx.db.patch(agreement._id, { status: "verified" })).rejects.toThrow();
    const { _id, _creationTime, agreementId: _agreementId, ...accepted } = (await ctx.db.get(agreement.revisionId)) as Record<string, unknown>;
    await expect(ctx.db.insert("planAgreementRevisions", accepted as never)).rejects.toThrow();
  });
});
