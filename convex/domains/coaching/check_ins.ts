import type { Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { instantForLocal, localDateAt, localMinuteAt } from "../../platform/time/local_calendar";
import type { checkInFactsValidator } from "../../schemaValidators";
import { learnerTimeZone } from "../learning_profile/clock";
import { challengeStanding, type ChallengeStanding } from "../learning_plan/standing";
import { checkInRunId, finishRun, startRun } from "./runs";
import { createGeneralCoachSession } from "./sessions";

export type CheckInFacts = Infer<typeof checkInFactsValidator>;
export type CheckInReason = CheckInFacts["reason"];
export type CheckInSkip = "turned_off" | "no_challenge" | "already_checked_in" | "quiet_hours" | "active_today" | "ignored" | "nothing_to_say";

export const CHECK_IN_HOURS = { fromMinute: 10 * 60, untilMinute: 20 * 60 } as const;
export const CHECK_INS_IGNORED_BEFORE_PAUSE = 2;

export type CheckInGate = {
  enabled: boolean;
  localDate: string;
  localMinute: number;
  checkedInToday: boolean;
  ignoredInARow: number;
  talkedToday: boolean;
  standing: ChallengeStanding | null;
};

export function checkInDecision(gate: CheckInGate): { reason: CheckInReason } | { skip: CheckInSkip } {
  if (!gate.enabled) return { skip: "turned_off" };
  if (!gate.standing) return { skip: "no_challenge" };
  if (gate.checkedInToday) return { skip: "already_checked_in" };
  if (gate.localMinute < CHECK_IN_HOURS.fromMinute || gate.localMinute >= CHECK_IN_HOURS.untilMinute) return { skip: "quiet_hours" };
  if (gate.talkedToday || gate.standing.practisedToday) return { skip: "active_today" };
  if (gate.ignoredInARow >= CHECK_INS_IGNORED_BEFORE_PAUSE) return { skip: "ignored" };
  if (gate.standing.daysLeft <= 2 && !gate.standing.finalTestMet) return { reason: "deadline_near" };
  if (gate.standing.startedBeforeToday && !gate.standing.practisedYesterday) return { reason: "missed_day" };
  return { skip: "nothing_to_say" };
}

function runByRunId(ctx: Pick<QueryCtx, "db">, runId: string) {
  return ctx.db.query("l2Runs").withIndex("by_runId", (q) => q.eq("runId", runId)).unique();
}

async function recentCheckIns(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  const done = await ctx.db.query("l2Runs")
    .withIndex("by_learningProfileId_and_status_and_startedAt", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "done"))
    .order("desc")
    .take(40);
  return done.filter((run) => run.trigger.kind === "check_in" && run.decision?.coachSessionId);
}

async function ignoredInARow(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  let ignored = 0;
  for (const run of (await recentCheckIns(ctx, learningProfileId)).slice(0, CHECK_INS_IGNORED_BEFORE_PAUSE)) {
    const session = await ctx.db.get(run.decision!.coachSessionId!);
    if (session && session.turnCount > 0) break;
    ignored += 1;
  }
  return ignored;
}

async function talkedSince(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, since: number) {
  const latest = await ctx.db.query("chatSessions")
    .withIndex("by_learningProfileId_and_updatedAt", (q) => q.eq("learningProfileId", learningProfileId).gte("updatedAt", since))
    .order("desc")
    .take(10);
  return latest.some((conversation) => conversation.turnCount > 0);
}

export async function checkInGate(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">, now: number): Promise<CheckInGate> {
  const timeZone = learnerTimeZone(learningProfile);
  const localDate = localDateAt(now, timeZone);
  return {
    enabled: learningProfile.l2CheckIns !== false,
    localDate,
    localMinute: localMinuteAt(now, timeZone),
    checkedInToday: Boolean(await runByRunId(ctx, checkInRunId(learningProfile._id, localDate))),
    ignoredInARow: await ignoredInARow(ctx, learningProfile._id),
    talkedToday: await talkedSince(ctx, learningProfile._id, instantForLocal(localDate, 0, timeZone)),
    standing: learningProfile.setupStatus === "completed" ? await challengeStanding(ctx, learningProfile, localDate) : null,
  };
}

export async function claimCheckIn(ctx: MutationCtx, learningProfile: Doc<"learningProfiles">, now: number) {
  const gate = await checkInGate(ctx, learningProfile, now);
  const decision = checkInDecision(gate);
  if ("skip" in decision) return null;
  const standing = gate.standing!;
  const runId = checkInRunId(learningProfile._id, gate.localDate);
  const facts: CheckInFacts = {
    kind: "check_in",
    reason: decision.reason,
    challengeTitle: standing.title,
    day: standing.day,
    days: standing.days,
    daysLeft: standing.daysLeft,
    dailyMinutes: standing.dailyMinutes,
    finalTestMet: standing.finalTestMet,
    doneYesterday: standing.practisedYesterday,
    ignoredInARow: gate.ignoredInARow,
  };
  const id = await startRun(ctx, {
    learningProfileId: learningProfile._id,
    runId,
    trigger: { kind: "check_in", localDate: gate.localDate, reason: decision.reason },
    activity: "checking_in",
    now,
  });
  await ctx.db.patch(id, { facts });
  return runId;
}

export async function checkInRun(ctx: Pick<QueryCtx, "db">, runId: string) {
  const run = await runByRunId(ctx, runId);
  const facts = run?.facts && "kind" in run.facts ? run.facts : null;
  if (!run || run.status !== "running" || run.trigger.kind !== "check_in" || !facts) return null;
  const learningProfile = await ctx.db.get(run.learningProfileId);
  if (!learningProfile) return null;
  const user = await ctx.db.get(learningProfile.userId);
  return { run, facts, learningProfile, displayName: user?.displayName };
}

export async function deliverCheckIn(ctx: MutationCtx, input: { runId: string; text: string; traceId?: string; now: number }) {
  const claimed = await checkInRun(ctx, input.runId);
  if (!claimed) return null;
  const { learningProfile } = claimed;
  const gate = await checkInGate(ctx, learningProfile, input.now);
  if (!gate.enabled || gate.talkedToday || gate.standing?.practisedToday) {
    await finishRun(ctx, { runId: input.runId, status: "done", decision: { move: "skipped", bubbles: 0 }, traceId: input.traceId, now: input.now });
    return null;
  }
  const text = input.text.trim().slice(0, 400);
  const { coachSessionId, generalConversationId } = await createGeneralCoachSession(ctx, learningProfile._id);
  await ctx.db.insert("chatMessages", {
    sessionId: generalConversationId,
    role: "assistant",
    content: text,
    sequence: 0,
    createdAt: input.now,
  });
  await ctx.db.patch(coachSessionId, { historyVisible: true, updatedAt: input.now });
  await finishRun(ctx, {
    runId: input.runId,
    status: "done",
    decision: { move: "check_in", bubbles: 1, coachSessionId, text },
    traceId: input.traceId,
    now: input.now,
  });
  return coachSessionId;
}

export async function todaysCheckIn(ctx: Pick<QueryCtx, "db">, learningProfile: Doc<"learningProfiles">, now: number) {
  const run = await runByRunId(ctx, checkInRunId(learningProfile._id, localDateAt(now, learnerTimeZone(learningProfile))));
  const coachSessionId = run?.status === "done" ? run.decision?.coachSessionId : undefined;
  if (!run || !coachSessionId || run.trigger.kind !== "check_in") return null;
  const session = await ctx.db.get(coachSessionId);
  if (!session || session.turnCount > 0 || session.status !== "active") return null;
  return { coachSessionId, text: run.decision!.text ?? "", reason: run.trigger.reason };
}
