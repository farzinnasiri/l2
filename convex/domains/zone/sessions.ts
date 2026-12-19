import { ConvexError } from "convex/values";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { emitSuccess } from "../../platform/observability/wide_events";
import { localMinuteAt } from "../../platform/time/local_calendar";
import { matchPracticeAnswer, normalizeAnswer } from "../../../shared/practice/answer_matching";
import { interestById } from "../../../shared/learning-profile/interest_catalog";
import { gradeZoneReply, zoneStep } from "../../../shared/zone/grading";
import type { ZoneLine, ZoneOutcome } from "../../../shared/zone/model";
import { learnerDay, learnerTimeZone } from "../learning_profile/clock";
import { recordActivityEvidence } from "../learning_plan/activity_evidence";
import { collectActivityHistory } from "../learning_plan/activity_history";
import { takeZoneAi, zoneAiAvailable } from "./ai_allowance";
import { advance, closingDue, creditsFor, keepGoing, startingSay, turnView } from "./conversation";
import { zoneHabits } from "./habits";
import { settleWord } from "./level_up";
import { termForWord } from "./library_words";
import { closing, greeting, MORE_REPLY, STOP_REPLY } from "./openers";
import type { ZoneExchange, ZoneReply, ZoneStoredMessage } from "./tables";
import { hourOf, topicDeck } from "./topics";

type Session = Doc<"zoneSessions">;
type Profile = Doc<"learningProfiles">;

export const ZONE_SESSION = {
  idleMs: 20 * 60_000,
  writerTimeoutMs: 45_000,
  preparedForMs: 3 * 3_600_000,
  resumeWithinMs: 3 * 3_600_000,
  recentSessions: 20,
  exchangesAhead: 1,
  keptMessages: 60,
  keptFacts: 8,
  keptTopics: 16,
  keptMissed: 6,
} as const;

export type ZoneJudgement = {
  outcome: Exclude<ZoneOutcome, "skip">;
  usedWord: boolean;
  correction?: string;
  note?: string;
  reaction?: ZoneLine;
};

export async function readMemory(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("zoneMemories")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

async function ensureMemory(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, now: number) {
  const memory = await readMemory(ctx, learningProfileId);
  if (memory) return memory;
  const id = await ctx.db.insert("zoneMemories", { learningProfileId, sessions: 0, facts: [], topics: [], missedWords: [], updatedAt: now });
  return (await ctx.db.get(id))!;
}

async function recentSessions(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("zoneSessions")
    .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", learningProfileId).eq("status", "ended"))
    .order("desc")
    .take(ZONE_SESSION.recentSessions);
}

export async function currentSession(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  for (const status of ["active", "prepared"] as const) {
    const session = await ctx.db.query("zoneSessions")
      .withIndex("by_learningProfileId_and_status_and_createdAt", (q) => q.eq("learningProfileId", learningProfileId).eq("status", status))
      .order("desc")
      .first();
    if (session) return session;
  }
  return null;
}

export function isIdle(session: Session, now: number) {
  return now - session.updatedAt > ZONE_SESSION.idleMs;
}

function isLate(session: Session, profile: Profile) {
  return hourOf(localMinuteAt(session.flow.turnStartedAt, learnerTimeZone(profile))) === "late";
}

export function currentExchange(session: Session, profile: Profile): ZoneExchange | null {
  if (session.status !== "active") return null;
  if (closingDue(session.flow) && !session.waiting) return closing(profile.language, session.flow.turn, isLate(session, profile), String(session._id));
  return session.ahead[0] ?? null;
}

export function upcomingLine(session: Session, profile: Profile): { key: string; line: ZoneLine } | null {
  const exchange = currentExchange(session, profile);
  const turn = session.flow.turn + 1;
  const next = !exchange || exchange.kind === "closing" ? session.ahead[0]
    : closingDue({ ...session.flow, answered: session.flow.answered + 1 }) ? closing(profile.language, turn, isLate(session, profile), String(session._id))
      : session.ahead[1];
  return next ? { key: `${turn}:${next.key}`, line: next.line } : null;
}

async function batterySnapshot(ctx: MutationCtx, profile: Profile, now: number) {
  const { localDate, timeZone } = learnerDay(profile, now);
  const { battery } = await collectActivityHistory(ctx, { learningProfileId: profile._id, localDate, timeZone, now });
  return { localDate, timeZone, dailyCredits: battery.dailyCredits, lifeMinutes: battery.todayLifeMinutes };
}

function needsWriting(session: Session) {
  return session.status !== "ended" && session.ahead.length < ZONE_SESSION.exchangesAhead;
}

async function runDry(ctx: MutationCtx, session: Session) {
  if (session.status !== "active" || session.ahead.length || session.waiting || closingDue(session.flow)) return;
  await ctx.db.patch(session._id, { flow: { ...session.flow, restAt: session.flow.answered } });
}

async function requestWriting(ctx: MutationCtx, session: Session, profile: Profile, now: number) {
  if (!needsWriting(session)) return;
  if (session.writing && now - session.writing.at < ZONE_SESSION.writerTimeoutMs) return;
  if (!await takeZoneAi(ctx, profile.userId, "zone_writer", now)) {
    await runDry(ctx, session);
    return;
  }
  const id = crypto.randomUUID();
  const first = session.messages.length === 0 && session.ahead.length === 0;
  await ctx.db.patch(session._id, { writing: { id, at: now, first } });
  await ctx.scheduler.runAfter(0, internal.domains.zone.actions_interface.writeExchange, { sessionId: session._id, writingId: id });
}

function interestTopics(profile: Profile) {
  return (profile.interests ?? []).flatMap((id) => {
    const interest = interestById(id);
    return interest ? [interest.label.toLowerCase()] : [];
  });
}

export async function prepareSession(ctx: MutationCtx, profile: Profile, now: number): Promise<Session> {
  const current = await currentSession(ctx, profile._id);
  if (current?.status === "active") {
    if (!isIdle(current, now)) return current;
    await endSession(ctx, current, profile, "idle", now);
  } else if (current && now - current.createdAt < ZONE_SESSION.preparedForMs) {
    await requestWriting(ctx, current, profile, now);
    return (await ctx.db.get(current._id))!;
  } else if (current) {
    await ctx.db.delete(current._id);
  }
  const existing = await currentSession(ctx, profile._id);
  if (existing) return existing;

  const timeZone = learnerTimeZone(profile);
  const [memory, past, writing] = await Promise.all([
    readMemory(ctx, profile._id),
    recentSessions(ctx, profile._id),
    zoneAiAvailable(ctx, profile.userId, "zone_reply", now),
  ]);
  const habits = zoneHabits(past, memory?.energy, now, timeZone);
  const typing = true;
  const id = await ctx.db.insert("zoneSessions", {
    learningProfileId: profile._id,
    status: "prepared",
    flow: {
      turn: 0, energy: habits.energy, say: startingSay(habits.energy, { typing, writing }), rightInRow: 0,
      answered: 0, restAt: habits.restAt, written: 0, writing, typing, turnStartedAt: now,
    },
    ahead: [],
    messages: [],
    settledTerms: [],
    missedWords: memory?.missedWords ?? [],
    topics: topicDeck({
      hour: habits.hour,
      interests: habits.hour === "late" ? [] : interestTopics(profile),
      recent: memory?.topics ?? [],
    }),
    battery: await batterySnapshot(ctx, profile, now),
    createdAt: now,
    updatedAt: now,
  });
  const session = (await ctx.db.get(id))!;
  await requestWriting(ctx, session, profile, now);
  return (await ctx.db.get(id))!;
}

export async function openSession(ctx: MutationCtx, session: Session, profile: Profile, now: number): Promise<Session> {
  if (session.status !== "prepared") return session;
  const timeZone = learnerTimeZone(profile);
  const [memory, past, battery] = await Promise.all([
    readMemory(ctx, profile._id),
    recentSessions(ctx, profile._id),
    batterySnapshot(ctx, profile, now),
  ]);
  const habits = zoneHabits(past, memory?.energy, now, timeZone);
  const ahead = session.ahead.length ? session.ahead : [greeting(profile.language)];
  await ctx.db.patch(session._id, {
    status: "active",
    battery,
    ahead,
    flow: { ...session.flow, energy: habits.energy, say: startingSay(habits.energy, session.flow), restAt: habits.restAt, turnStartedAt: now },
    openedAt: now,
    updatedAt: now,
  });
  await ctx.scheduler.runAfter(ZONE_SESSION.idleMs + 60_000, internal.domains.zone.interface.closeIfIdle, { sessionId: session._id });
  await emitSuccess(ctx, "zone_session_open", String(profile.userId), {
    "learning_profile.id": String(profile._id),
    "zone.session_id": String(session._id),
    "zone.written_ahead": session.ahead.length,
    "zone.energy": habits.energy,
    "zone.hour": habits.hour,
    "zone.rest_at": habits.restAt,
    "zone.prepared_ms_ago": now - session.createdAt,
  });
  const opened = (await ctx.db.get(session._id))!;
  await requestWriting(ctx, opened, profile, now);
  return (await ctx.db.get(session._id))!;
}

async function creditAnswers(ctx: MutationCtx, session: Session, profile: Profile, answered: number, now: number) {
  const credits = creditsFor(answered);
  if (!credits) return;
  const sourceId = `zone:${session._id}`;
  const evidence = await recordActivityEvidence(ctx, {
    userId: profile.userId, learningProfileId: profile._id, sourceKind: "zone_session", sourceId,
    family: "production", launchKind: "zone", credits, occurredAt: now, allowPlanReconciliation: false,
  });
  if (evidence && evidence.credits < credits) await ctx.db.patch(evidence._id, { credits, occurredAt: now });
}

function withMissed(missed: string[], word: string | undefined, shaky: boolean) {
  if (!word || !shaky) return missed;
  const key = normalizeAnswer(word);
  return [word, ...missed.filter((other) => normalizeAnswer(other) !== key)].slice(0, ZONE_SESSION.keptMissed);
}

function l2Message(key: string, line: ZoneLine): ZoneStoredMessage {
  return { key, from: "l2", text: line.text, translation: line.translation, face: line.face };
}

type Settled = {
  exchange: ZoneExchange;
  reply: ZoneReply | null;
  said: string;
  judgement: ZoneJudgement | { outcome: "skip"; usedWord: false };
  helped: boolean;
  now: number;
};

async function settleTurn(ctx: MutationCtx, session: Session, profile: Profile, input: Settled) {
  const { exchange, reply, judgement, helped, now } = input;
  const view = turnView(exchange, session.flow);
  const step = zoneStep(judgement.outcome, helped);
  const word = reply?.word;
  const settled = word
    ? await settleWord(ctx, { session, profile, word, say: view.say, outcome: judgement.outcome, helped, usedWord: judgement.usedWord, now })
    : { termId: null, level: null, levelUp: null };
  const saved = Boolean(word && (word.termId || await termForWord(ctx, profile._id, word.text)));
  const mine: ZoneStoredMessage[] = reply ? [{
    key: `${view.key}:you`,
    from: "you",
    text: input.said,
    translation: reply.meaning,
    outcome: step,
    ...("correction" in judgement && judgement.correction ? { correction: judgement.correction } : {}),
    ...("note" in judgement && judgement.note ? { note: judgement.note } : {}),
    ...(settled.levelUp ? { levelUp: settled.levelUp } : {}),
    ...(word ? { word: { text: word.text, translation: word.translation, saved, ...(settled.level !== null ? { level: settled.level } : {}) } } : {}),
  }, l2Message(`${view.key}:re`, ("reaction" in judgement && judgement.reaction) || reply.reaction)] : [];
  const flow = advance(session.flow, step, now);
  await ctx.db.patch(session._id, {
    flow,
    ahead: session.ahead.filter((other) => other.key !== exchange.key),
    messages: [...session.messages, l2Message(`${view.key}:l2`, exchange.line), ...mine].slice(-ZONE_SESSION.keptMessages),
    waiting: undefined,
    settledTerms: settled.termId ? [...new Set([...session.settledTerms, settled.termId])] : session.settledTerms,
    missedWords: withMissed(session.missedWords, word?.text, step === "miss" || step === "close"),
    updatedAt: now,
  });
  if (step !== "skip") await creditAnswers(ctx, session, profile, flow.answered, now);
  await requestWriting(ctx, (await ctx.db.get(session._id))!, profile, now);
}

async function closeTurn(ctx: MutationCtx, session: Session, profile: Profile, exchange: ZoneExchange, replyKey: string, now: number) {
  const reply = exchange.replies.find((candidate) => candidate.key === replyKey);
  if (!reply) throw new ConvexError("That reply is not on offer");
  const key = `${session.flow.turn}:${exchange.key}`;
  const stopping = replyKey === STOP_REPLY;
  await ctx.db.patch(session._id, {
    flow: stopping ? { ...session.flow, turn: session.flow.turn + 1 } : keepGoing(session.flow, now),
    messages: [
      ...session.messages,
      l2Message(`${key}:l2`, exchange.line),
      { key: `${key}:you`, from: "you" as const, text: reply.text, translation: reply.meaning },
      l2Message(`${key}:re`, reply.reaction),
    ].slice(-ZONE_SESSION.keptMessages),
    updatedAt: now,
  });
  const updated = (await ctx.db.get(session._id))!;
  if (stopping) await endSession(ctx, updated, profile, "rested", now);
  else await requestWriting(ctx, updated, profile, now);
}

function composed(reply: ZoneReply, gap: { before: string; after: string } | null, said: string) {
  return gap ? `${gap.before}${said.trim()}${gap.after}` : reply.text;
}

function unaidedJudgement(reply: ZoneReply, said: string): ZoneJudgement {
  const usedWord = Boolean(reply.word && said.toLocaleLowerCase().includes(reply.word.text.toLocaleLowerCase()));
  return { outcome: "close", usedWord };
}

export async function answerTurn(ctx: MutationCtx, session: Session, profile: Profile, input: {
  reply: string;
  said: string;
  helped: boolean;
  now: number;
}) {
  const exchange = currentExchange(session, profile);
  if (!exchange || session.waiting) return;
  if (exchange.kind === "closing") {
    await closeTurn(ctx, session, profile, exchange, input.reply, input.now);
    return;
  }
  const reply = exchange.replies.find((candidate) => candidate.key === input.reply);
  if (!reply) throw new ConvexError("That reply is not on offer");
  const view = turnView(exchange, session.flow);
  const shown = view.replies.find((candidate) => candidate.key === reply.key)!;
  const base = { exchange, reply, helped: input.helped, now: input.now };
  if (view.say !== "write") {
    const outcome = gradeZoneReply(view.say, shown, input.said);
    const said = view.say === "tap" ? reply.text : composed(reply, shown.gap, input.said);
    await settleTurn(ctx, session, profile, {
      ...base, said, judgement: { outcome, usedWord: true, ...(outcome === "right" ? {} : { correction: reply.text }) },
    });
    return;
  }
  if (matchPracticeAnswer(input.said, reply.text) === "exact") {
    await settleTurn(ctx, session, profile, { ...base, said: input.said, judgement: { outcome: "right", usedWord: true } });
    return;
  }
  if (await takeZoneAi(ctx, profile.userId, "zone_reply", input.now)) {
    await ctx.db.patch(session._id, {
      waiting: { turn: session.flow.turn, key: view.key, reply: reply.key, text: input.said, helped: input.helped, at: input.now },
      updatedAt: input.now,
    });
    await ctx.scheduler.runAfter(0, internal.domains.zone.actions_interface.reply, { sessionId: session._id, turn: session.flow.turn });
    return;
  }
  await ctx.db.patch(session._id, { flow: { ...session.flow, writing: false } });
  await settleTurn(ctx, (await ctx.db.get(session._id))!, profile, { ...base, said: input.said, judgement: unaidedJudgement(reply, input.said) });
}

export async function settleWaiting(ctx: MutationCtx, session: Session, profile: Profile, judgement: ZoneJudgement | null, now: number) {
  const { waiting } = session;
  const exchange = session.ahead[0];
  const reply = exchange?.replies.find((candidate) => candidate.key === waiting?.reply);
  if (!waiting || !exchange || !reply || session.status !== "active") return;
  await settleTurn(ctx, session, profile, {
    exchange, reply, said: waiting.text, helped: waiting.helped, now,
    judgement: judgement ?? unaidedJudgement(reply, waiting.text),
  });
}

export async function attachLateReply(ctx: MutationCtx, session: Session, key: string, judgement: ZoneJudgement) {
  await ctx.db.patch(session._id, {
    messages: session.messages.map((message) => {
      if (message.key === `${key}:you`) {
        return { ...message, outcome: judgement.outcome, correction: judgement.correction, note: judgement.note };
      }
      return message.key === `${key}:re` && judgement.reaction ? { ...message, ...judgement.reaction } : message;
    }),
  });
}

export async function skipTurn(ctx: MutationCtx, session: Session, profile: Profile, now: number) {
  const exchange = currentExchange(session, profile);
  if (!exchange || session.waiting) return;
  if (exchange.kind === "closing") {
    await closeTurn(ctx, session, profile, exchange, MORE_REPLY, now);
    return;
  }
  await settleTurn(ctx, session, profile, { exchange, reply: null, said: "", helped: false, judgement: { outcome: "skip", usedWord: false }, now });
}

function newFacts(facts: string[], learned: string[]) {
  const seen = new Set<string>();
  return [...learned, ...facts].filter((fact) => {
    const key = fact.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, ZONE_SESSION.keptFacts);
}

async function withTerms(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, exchanges: ZoneExchange[]) {
  return await Promise.all(exchanges.map(async (exchange) => ({
    ...exchange,
    replies: await Promise.all(exchange.replies.map(async (reply) => {
      if (!reply.word) return reply;
      const term = await termForWord(ctx, learningProfileId, reply.word.text);
      return term ? { ...reply, word: { ...reply.word, termId: term._id } } : reply;
    })),
  })));
}

export async function acceptExchange(ctx: MutationCtx, session: Session, written: { exchange: ZoneExchange; learned: string[] } | null, now: number) {
  const first = session.writing?.first ?? false;
  if (!written) {
    await ctx.db.patch(session._id, { writing: undefined });
    await runDry(ctx, (await ctx.db.get(session._id))!);
    return;
  }
  if (written.learned.length) {
    const memory = await ensureMemory(ctx, session.learningProfileId, now);
    await ctx.db.patch(memory._id, { facts: newFacts(memory.facts, written.learned), updatedAt: now });
  }
  const greeted = first && session.ahead[0]?.kind === "greeting";
  const fresh = greeted ? [] : await withTerms(ctx, session.learningProfileId, [written.exchange]);
  await ctx.db.patch(session._id, {
    ahead: [...session.ahead, ...fresh],
    flow: { ...session.flow, written: session.flow.written + fresh.length },
    writing: undefined,
  });
  const updated = (await ctx.db.get(session._id))!;
  const profile = await ctx.db.get(session.learningProfileId);
  if (profile && updated.status === "active" && updated.ahead.length < ZONE_SESSION.exchangesAhead) await requestWriting(ctx, updated, profile, now);
}

export async function endSession(ctx: MutationCtx, session: Session, profile: Profile, reason: NonNullable<Session["endReason"]>, now: number) {
  if (session.status !== "active") return;
  const memory = await ensureMemory(ctx, profile._id, now);
  const played = session.flow.answered > 0;
  await ctx.db.patch(memory._id, {
    sessions: memory.sessions + (played && !session.counted ? 1 : 0),
    topics: [...new Set([...session.topics, ...memory.topics])].slice(0, ZONE_SESSION.keptTopics),
    missedWords: session.missedWords,
    ...(played ? { energy: session.flow.energy, playedAt: session.updatedAt } : {}),
    updatedAt: now,
  });
  await ctx.db.patch(session._id, {
    status: "ended", endReason: reason, endedAt: now, waiting: undefined,
    ...(played ? { counted: true } : {}),
  });
  await ctx.scheduler.runAfter(ZONE_SESSION.idleMs, internal.domains.zone.interface.prepareNext, { learningProfileId: profile._id });
  await emitSuccess(ctx, "zone_session_end", String(profile.userId), {
    "learning_profile.id": String(profile._id),
    "zone.session_id": String(session._id),
    "zone.reason": reason,
    "zone.answered": session.flow.answered,
    "zone.say": session.flow.say,
    "zone.energy": session.flow.energy,
    "zone.level_ups": session.messages.filter((message) => message.levelUp).length,
    "zone.credits": creditsFor(session.flow.answered),
    "zone.duration_ms": now - (session.openedAt ?? now),
  });
}

async function activateAgain(ctx: MutationCtx, session: Session, profile: Profile, flow: Session["flow"], now: number) {
  const newer = await currentSession(ctx, session.learningProfileId);
  if (newer?.status === "active") return session;
  if (newer) await ctx.db.delete(newer._id);
  await ctx.db.patch(session._id, {
    status: "active", endReason: undefined, endedAt: undefined, writing: undefined, updatedAt: now,
    flow: { ...flow, turnStartedAt: now },
  });
  await ctx.scheduler.runAfter(ZONE_SESSION.idleMs + 60_000, internal.domains.zone.interface.closeIfIdle, { sessionId: session._id });
  await requestWriting(ctx, (await ctx.db.get(session._id))!, profile, now);
  return (await ctx.db.get(session._id))!;
}

export async function wakeSession(ctx: MutationCtx, session: Session, profile: Profile, now: number) {
  return session.status === "ended" && session.endReason === "idle" ? await activateAgain(ctx, session, profile, session.flow, now) : session;
}

export async function reopenSession(ctx: MutationCtx, session: Session, profile: Profile, now: number) {
  if (session.status !== "ended") return;
  await activateAgain(ctx, session, profile, closingDue(session.flow) ? keepGoing(session.flow, now) : session.flow, now);
}

export async function resumeSession(ctx: MutationCtx, profile: Profile, now: number) {
  const [last] = await recentSessions(ctx, profile._id);
  if (!last || last.endReason === "rested" || closingDue(last.flow) || now - (last.endedAt ?? 0) > ZONE_SESSION.resumeWithinMs) return null;
  if ((await currentSession(ctx, profile._id))?.status === "active") return null;
  const resumed = await activateAgain(ctx, last, profile, last.flow, now);
  return resumed.status === "active" ? resumed : null;
}
