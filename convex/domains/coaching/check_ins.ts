import type { Infer } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { addLocalDays, instantForLocal, localDateAt, localDaysBetween, localMinuteAt } from "../../platform/time/local_calendar";
import type { checkInFactsValidator } from "../../schemaValidators";
import { learnerTimeZone } from "../learning_profile/clock";
import { challengeStanding, practisedOn, type ChallengeStanding } from "../learning_plan/standing";
import { lastSeenAt, notify } from "../notifications/delivery";
import { zonePlayedSince, zoneWaiting } from "../zone/thread_status";
import { buildSessionLaunchCard } from "./cards";
import { checkInRunId, finishRun, startRun } from "./runs";
import { createGeneralCoachSession } from "./sessions";

export type CheckInFacts = Infer<typeof checkInFactsValidator>;
export type CheckInReason = CheckInFacts["reason"];
export type CheckInSkip = "turned_off" | "no_challenge" | "already_checked_in" | "quiet_hours" | "active_today" | "ignored" | "nothing_to_say";

export const CHECK_IN_HOURS = { fromMinute: 10 * 60, untilMinute: 20 * 60 } as const;
export const CHECK_INS_IGNORED_BEFORE_PAUSE = 2;
export const AWAY_AFTER_DAYS = 3;
export const AWAY_CHECK_INS_DAYS_APART = 4;
export const ZONE_CHECK_INS_DAYS_APART = 2;
const USUAL_MINUTE_WHEN_UNKNOWN = 18 * 60;
const LAST_SEND_MINUTE = CHECK_IN_HOURS.untilMinute - 15;
const USUAL_TIME_SAMPLE = 20;

export type CheckInGate = {
  enabled: boolean;
  localDate: string;
  localMinute: number;
  sendFromMinute: number;
  checkedInToday: boolean;
  ignoredInARow: number;
  talkedToday: boolean;
  standing: ChallengeStanding | null;
  daysAway: number | null;
  daysSinceCheckIn: number | null;
  zoneWaiting: { line: string } | null;
};

export function checkInDecision(gate: CheckInGate): { reason: CheckInReason } | { skip: CheckInSkip } {
  if (!gate.enabled) return { skip: "turned_off" };
  const away = !gate.standing && gate.daysAway !== null && gate.daysAway >= AWAY_AFTER_DAYS;
  const zoneWaits = gate.zoneWaiting !== null && (gate.daysSinceCheckIn === null || gate.daysSinceCheckIn >= ZONE_CHECK_INS_DAYS_APART);
  if (!gate.standing && !away && !zoneWaits) return { skip: "no_challenge" };
  if (gate.checkedInToday) return { skip: "already_checked_in" };
  if (gate.localMinute < gate.sendFromMinute || gate.localMinute >= CHECK_IN_HOURS.untilMinute) return { skip: "quiet_hours" };
  if (gate.talkedToday || gate.standing?.practisedToday) return { skip: "active_today" };
  if (gate.ignoredInARow >= CHECK_INS_IGNORED_BEFORE_PAUSE) return { skip: "ignored" };
  if (gate.standing && gate.standing.daysLeft <= 2 && !gate.standing.finalTestMet) return { reason: "deadline_near" };
  if (zoneWaits) return { reason: "zone" };
  if (!gate.standing) {
    return gate.daysSinceCheckIn === null || gate.daysSinceCheckIn >= AWAY_CHECK_INS_DAYS_APART
      ? { reason: "away" }
      : { skip: "nothing_to_say" };
  }
  if (gate.standing.startedBeforeToday && !gate.standing.practisedYesterday) return { reason: "missed_day" };
  return { skip: "nothing_to_say" };
}

export function sendFromMinute(usualMinutes: number[]) {
  if (!usualMinutes.length) return USUAL_MINUTE_WHEN_UNKNOWN;
  const sorted = [...usualMinutes].sort((left, right) => left - right);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  return Math.min(Math.max(median, CHECK_IN_HOURS.fromMinute), LAST_SEND_MINUTE);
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

async function ignoredInARow(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">, checkIns: Doc<"l2Runs">[]) {
  let ignored = 0;
  for (const run of checkIns.slice(0, CHECK_INS_IGNORED_BEFORE_PAUSE)) {
    const session = await ctx.db.get(run.decision!.coachSessionId!);
    if (session && session.turnCount > 0) break;
    if (run.trigger.kind === "check_in" && run.trigger.reason === "zone" && await zonePlayedSince(ctx, learningProfileId, run.startedAt)) break;
    ignored += 1;
  }
  return ignored;
}

async function recentConversations(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  const latest = await ctx.db.query("chatSessions")
    .withIndex("by_learningProfileId_and_updatedAt", (q) => q.eq("learningProfileId", learningProfileId))
    .order("desc")
    .take(USUAL_TIME_SAMPLE);
  return latest.filter((conversation) => conversation.turnCount > 0);
}

async function lastActiveDate(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">, conversations: Doc<"chatSessions">[], localDate: string, timeZone: string) {
  for (let back = 0; back <= AWAY_AFTER_DAYS; back += 1) {
    const date = addLocalDays(localDate, -back);
    if (await practisedOn(ctx, learningProfile._id, date)) return date;
  }
  const latest = Math.max(conversations[0]?.updatedAt ?? 0, await lastSeenAt(ctx, learningProfile.userId));
  return latest ? localDateAt(latest, timeZone) : null;
}

export async function checkInGate(ctx: QueryCtx, learningProfile: Doc<"learningProfiles">, now: number): Promise<CheckInGate> {
  const timeZone = learnerTimeZone(learningProfile);
  const localDate = localDateAt(now, timeZone);
  const checkIns = await recentCheckIns(ctx, learningProfile._id);
  const conversations = await recentConversations(ctx, learningProfile._id);
  const standing = learningProfile.setupStatus === "completed" ? await challengeStanding(ctx, learningProfile, localDate) : null;
  const active = standing || learningProfile.setupStatus !== "completed" ? null : await lastActiveDate(ctx, learningProfile, conversations, localDate, timeZone);
  const lastCheckIn = checkIns[0]?.trigger.kind === "check_in" ? checkIns[0].trigger.localDate : null;
  return {
    enabled: learningProfile.l2CheckIns !== false,
    localDate,
    localMinute: localMinuteAt(now, timeZone),
    sendFromMinute: sendFromMinute(conversations.map((conversation) => localMinuteAt(conversation.updatedAt, timeZone))),
    checkedInToday: Boolean(await runByRunId(ctx, checkInRunId(learningProfile._id, localDate))),
    ignoredInARow: await ignoredInARow(ctx, learningProfile._id, checkIns),
    talkedToday: (conversations[0]?.updatedAt ?? 0) >= instantForLocal(localDate, 0, timeZone),
    standing,
    daysAway: active ? localDaysBetween(active, localDate) : null,
    daysSinceCheckIn: lastCheckIn ? localDaysBetween(lastCheckIn, localDate) : null,
    zoneWaiting: await zoneWaiting(ctx, learningProfile._id, addLocalDays(localDate, -1), timeZone),
  };
}

function checkInFacts(gate: CheckInGate, reason: CheckInReason): CheckInFacts {
  if (reason === "away") return { kind: "check_in", reason, daysAway: gate.daysAway ?? AWAY_AFTER_DAYS, ignoredInARow: gate.ignoredInARow };
  if (reason === "zone") return { kind: "check_in", reason, ...gate.zoneWaiting! };
  const standing = gate.standing!;
  return {
    kind: "check_in",
    reason,
    challengeTitle: standing.title,
    day: standing.day,
    days: standing.days,
    daysLeft: standing.daysLeft,
    dailyMinutes: standing.dailyMinutes,
    finalTestMet: standing.finalTestMet,
    doneYesterday: standing.practisedYesterday,
    ignoredInARow: gate.ignoredInARow,
  };
}

export async function claimCheckIn(ctx: MutationCtx, learningProfile: Doc<"learningProfiles">, now: number) {
  const gate = await checkInGate(ctx, learningProfile, now);
  const decision = checkInDecision(gate);
  if ("skip" in decision) return null;
  const runId = checkInRunId(learningProfile._id, gate.localDate);
  const id = await startRun(ctx, {
    learningProfileId: learningProfile._id,
    runId,
    trigger: { kind: "check_in", localDate: gate.localDate, reason: decision.reason },
    activity: "checking_in",
    now,
  });
  await ctx.db.patch(id, { facts: checkInFacts(gate, decision.reason) });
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
    ...(claimed.facts.reason === "zone" ? { ui: buildSessionLaunchCard("In the Zone", { kind: "zone" }) } : {}),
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
  await notify(ctx, { learningProfileId: learningProfile._id, kind: "check_in", body: text, coachSessionId, now: input.now });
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
