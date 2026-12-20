import { ConvexError } from "convex/values";
import { internal } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { emitSuccess } from "../../platform/observability/wide_events";
import { localMinuteAt } from "../../platform/time/local_calendar";
import { matchPracticeAnswer } from "../../../shared/practice/answer_matching";
import { interestById } from "../../../shared/learning-profile/interest_catalog";
import { gradeZoneReply, zoneStep } from "../../../shared/zone/grading";
import type { ZoneLine, ZoneOutcome, ZoneSay } from "../../../shared/zone/model";
import { assignedAccessPlanKey } from "../access/plans";
import { learnerDay, learnerTimeZone } from "../learning_profile/clock";
import { recordActivityEvidence } from "../learning_plan/activity_evidence";
import { collectActivityHistory } from "../learning_plan/activity_history";
import { takeZoneAi, zoneAiAvailable } from "./ai_allowance";
import { itemRange, taughtItems, zoneItem } from "./catalog";
import { advance, closingDue, creditsFor, keepGoing, turnView } from "./conversation";
import { zoneHabits } from "./habits";
import { pickSlots, recentTraces, termKey, trace } from "./journey";
import { settleWord } from "./level_up";
import { termForWord } from "./library_words";
import { closing, greeting, MORE_REPLY, STOP_REPLY } from "./openers";
import { photoPremise, readyPhoto } from "./photos";
import type { ZoneEvent, ZoneExchange, ZoneFlow, ZoneReply, ZoneStoredMessage, ZoneVoice } from "./tables";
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
  keptCallbacks: 6,
  startingStretch: 0.5,
  stretchForHarderItems: 0.7,
} as const;

export type ZoneJudgement = {
  outcome: Exclude<ZoneOutcome, "skip">;
  usedWord: boolean;
  correction?: string;
  note?: string;
  reaction?: ZoneLine;
  learned?: string[];
};

export async function readMemory(ctx: Pick<QueryCtx, "db">, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("zoneMemories")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

async function ensureMemory(ctx: MutationCtx, learningProfileId: Id<"learningProfiles">, now: number) {
  const memory = await readMemory(ctx, learningProfileId);
  if (memory) return memory;
  const id = await ctx.db.insert("zoneMemories", {
    learningProfileId, sessions: 0, facts: [], topics: [], style: [], callbacks: [], seenPhotos: [], updatedAt: now,
  });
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

function itemLevel(proficiency: number, stretch: number) {
  const base = proficiency <= 2 ? 1 : proficiency === 3 ? 2 : 3;
  return Math.min(3, base + (stretch >= ZONE_SESSION.stretchForHarderItems ? 1 : 0));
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
  const [memory, past, judge, traces, accessPlanKey] = await Promise.all([
    readMemory(ctx, profile._id),
    recentSessions(ctx, profile._id),
    zoneAiAvailable(ctx, profile.userId, "zone_reply", now),
    recentTraces(ctx, profile._id),
    assignedAccessPlanKey(ctx, profile.userId),
  ]);
  const habits = zoneHabits(past, now, timeZone);
  const stretch = memory?.stretch ?? ZONE_SESSION.startingStretch;
  const { photo, drawId } = await readyPhoto(ctx, { seen: memory?.seenPhotos ?? [], now });
  const callback = memory?.callbacks.findLast((candidate) => !candidate.usedAt)?.gist;
  const id = await ctx.db.insert("zoneSessions", {
    learningProfileId: profile._id,
    status: "prepared",
    flow: {
      turn: 0, effort: "tap", calm: false, stretch, answered: 0, restAt: habits.restAt, written: 0, judge,
      topic: 0, onTopic: 0, lastTeach: -9, offered: [], turnStartedAt: now,
    },
    agenda: {
      slots: pickSlots({ items: taughtItems(profile.language), traces, maxLevel: itemLevel(profile.proficiency ?? 1, stretch), now, random: Math.random }),
      ...(photo ? { photo: { ...photo, shown: false } } : {}),
      ...(callback ? { callback } : {}),
    },
    ahead: [],
    messages: [],
    settledTerms: [],
    topics: topicDeck({
      hour: habits.hour,
      interests: habits.hour === "late" ? [] : interestTopics(profile),
      recent: memory?.topics ?? [],
    }),
    battery: await batterySnapshot(ctx, profile, now),
    createdAt: now,
    updatedAt: now,
  });
  if (drawId) {
    await ctx.scheduler.runAfter(0, internal.domains.zone.photo_actions.draw, {
      photoId: drawId, sessionId: id, learningProfileId: profile._id, accessPlanKey,
    });
  }
  const session = (await ctx.db.get(id))!;
  await requestWriting(ctx, session, profile, now);
  return (await ctx.db.get(id))!;
}

export async function openSession(ctx: MutationCtx, session: Session, profile: Profile, now: number): Promise<Session> {
  if (session.status !== "prepared") return session;
  const timeZone = learnerTimeZone(profile);
  const [past, battery] = await Promise.all([recentSessions(ctx, profile._id), batterySnapshot(ctx, profile, now)]);
  const habits = zoneHabits(past, now, timeZone);
  const ahead = session.ahead.length ? session.ahead : [greeting(profile.language)];
  await ctx.db.patch(session._id, {
    status: "active",
    battery,
    ahead,
    flow: { ...session.flow, restAt: habits.restAt, turnStartedAt: now },
    openedAt: now,
    updatedAt: now,
  });
  await ctx.scheduler.runAfter(ZONE_SESSION.idleMs + 60_000, internal.domains.zone.interface.closeIfIdle, { sessionId: session._id });
  await emitSuccess(ctx, "zone_session_open", String(profile.userId), {
    "learning_profile.id": String(profile._id),
    "zone.session_id": String(session._id),
    "zone.written_ahead": session.ahead.length,
    "zone.stretch": session.flow.stretch,
    "zone.slots": session.agenda.slots.length,
    "zone.photo": Boolean(session.agenda.photo),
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

const PATTERN_STRUGGLE = 3;

async function struggled(ctx: MutationCtx, session: Session, key: string) {
  const last = await ctx.db.query("zoneTraces")
    .withIndex("by_learningProfileId_and_key_and_at", (q) => q.eq("learningProfileId", session.learningProfileId).eq("key", key))
    .order("desc")
    .take(PATTERN_STRUGGLE - 1);
  return last.some((earlier) => earlier.event === "missed");
}

function afterIntent(flow: ZoneFlow, reply: ZoneReply | null): ZoneFlow {
  if (reply?.intent === "easier") return { ...flow, effort: "tap", calm: true };
  if (reply?.intent === "lead") return { ...flow, effort: "keys", pending: "lead" };
  if (reply?.intent === "change_topic" || reply?.intent === "clue") return { ...flow, pending: reply.intent };
  return flow;
}

async function traceTurn(ctx: MutationCtx, session: Session, profile: Profile, input: Settled & { say: ZoneSay; step: ZoneOutcome }) {
  const { exchange, reply, step, say, now } = input;
  const events: [string, ZoneEvent][] = [];
  if (exchange.beat === "introduce" && exchange.item) {
    events.push([exchange.item, reply?.intent === "explain" ? "noticed" : "met"]);
  }
  const item = zoneItem(profile.language, reply?.item);
  if (reply && item) {
    const unaided = step === "right" && !input.helped;
    if (say === "tap") events.push([item.key, "chose"]);
    else if (say === "write") events.push([item.key, unaided && itemRange(input.said, item) ? "produced" : "chose"]);
    else events.push([item.key, unaided ? "recalled" : step === "right" ? "noticed" : "missed"]);
  } else if (exchange.beat === "recall" && exchange.item && step === "skip") {
    events.push([exchange.item, "missed"]);
  } else if (reply?.word && say !== "tap") {
    if (step === "miss" || step === "close") events.push([termKey(reply.word.text), "missed"]);
    else if (step === "right" && !input.helped) events.push([termKey(reply.word.text), "recalled"]);
  }
  const reveal = item?.kind === "pattern" && events.some(([, event]) => event === "missed") && await struggled(ctx, session, item.key);
  for (const [key, event] of events) await trace(ctx, session, key, event, now);
  return reveal ? item.note : null;
}

async function remember(ctx: MutationCtx, session: Session, input: { learned?: string[]; voice?: ZoneVoice; now: number }) {
  if (!input.learned?.length && !input.voice) return;
  const memory = await ensureMemory(ctx, session.learningProfileId, input.now);
  const style = input.voice
    ? [...memory.style.filter((entry) => entry.voice !== input.voice), { voice: input.voice, count: (memory.style.find((entry) => entry.voice === input.voice)?.count ?? 0) + 1 }]
    : memory.style;
  await ctx.db.patch(memory._id, { facts: newFacts(memory.facts, input.learned ?? []), style, updatedAt: input.now });
}

async function settleTurn(ctx: MutationCtx, session: Session, profile: Profile, input: Settled) {
  const { exchange, reply, judgement, helped, now } = input;
  const view = turnView(exchange, session.flow);
  const step = zoneStep(judgement.outcome, helped);
  const word = reply?.word;
  const settled = word && !reply.intent
    ? await settleWord(ctx, { session, profile, word, say: view.say, outcome: judgement.outcome, helped, usedWord: judgement.usedWord, now })
    : { termId: null, level: null, levelUp: null };
  const saved = Boolean(word && (word.termId || await termForWord(ctx, profile._id, word.text)));
  const reveal = await traceTurn(ctx, session, profile, { ...input, say: view.say, step });
  const note = ("note" in judgement && judgement.note) || reveal;
  const taught = reply?.item && !reply.intent ? reply.item : reply?.intent === "explain" ? exchange.item : undefined;
  const mine: ZoneStoredMessage[] = reply ? [{
    key: `${view.key}:you`,
    from: "you",
    text: input.said,
    translation: reply.meaning,
    outcome: step,
    ...("correction" in judgement && judgement.correction ? { correction: judgement.correction } : {}),
    ...(note ? { note } : {}),
    ...(settled.levelUp ? { levelUp: settled.levelUp } : {}),
    ...(taught ? { item: taught } : {}),
    ...(word ? { word: { text: word.text, translation: word.translation, saved, ...(settled.level !== null ? { level: settled.level } : {}) } } : {}),
  }, {
    ...l2Message(`${view.key}:re`, ("reaction" in judgement && judgement.reaction) || reply.reaction),
    ...(exchange.photoId ? { photoId: exchange.photoId } : {}),
  }] : [];
  const flow = afterIntent(advance(session.flow, view.say, step, now), reply);
  await ctx.db.patch(session._id, {
    flow,
    ahead: session.ahead.filter((other) => other.key !== exchange.key),
    messages: [...session.messages, l2Message(`${view.key}:l2`, exchange.line), ...mine].slice(-ZONE_SESSION.keptMessages),
    waiting: undefined,
    settledTerms: settled.termId ? [...new Set([...session.settledTerms, settled.termId])] : session.settledTerms,
    updatedAt: now,
  });
  await remember(ctx, session, {
    learned: "learned" in judgement ? judgement.learned : undefined,
    voice: view.say === "tap" && !reply?.intent ? reply?.voice : undefined,
    now,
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
  await ctx.db.patch(session._id, { flow: { ...session.flow, judge: false } });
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
  await remember(ctx, session, { learned: judgement.learned, now: Date.now() });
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

function afterWriting(session: Session, exchange: ZoneExchange) {
  const { flow, agenda } = session;
  const taught = exchange.item && exchange.beat !== "chat" && exchange.beat !== "photo";
  const offered = exchange.replies.flatMap((reply) => reply.intent ?? []);
  return {
    flow: {
      ...flow,
      written: flow.written + 1,
      topic: exchange.topicMove === "open" ? flow.topic + 1 : flow.topic,
      onTopic: exchange.topicMove === "continue" ? flow.onTopic + 1 : 1,
      lastTeach: taught ? flow.written : flow.lastTeach,
      offered: [...new Set([...flow.offered, ...offered])],
      pending: undefined,
    },
    agenda: {
      ...agenda,
      slots: agenda.slots.map((slot) => taught && slot.key === exchange.item ? { ...slot, done: slot.done + 1, at: flow.written } : slot),
      ...(agenda.photo && exchange.photoId ? { photo: { ...agenda.photo, shown: true } } : {}),
      ...(exchange.callback ? { callback: undefined } : {}),
    },
  };
}

async function rememberShared(ctx: MutationCtx, session: Session, exchange: ZoneExchange, now: number) {
  const premise = exchange.photoId && session.agenda.photo ? photoPremise(session.agenda.photo.premise) : null;
  if (!premise && !exchange.callback) return;
  const memory = await ensureMemory(ctx, session.learningProfileId, now);
  const callbacks = memory.callbacks.map((entry) => entry.gist === exchange.callback ? { ...entry, usedAt: now } : entry);
  await ctx.db.patch(memory._id, {
    callbacks: premise ? [{ gist: `the photo you showed them: ${premise.payoff}`, at: now }, ...callbacks].slice(0, ZONE_SESSION.keptCallbacks) : callbacks,
    seenPhotos: premise ? [...new Set([...memory.seenPhotos, premise.key])] : memory.seenPhotos,
    updatedAt: now,
  });
}

export async function acceptExchange(ctx: MutationCtx, session: Session, exchange: ZoneExchange | null, now: number) {
  const first = session.writing?.first ?? false;
  if (!exchange) {
    await ctx.db.patch(session._id, { writing: undefined });
    await runDry(ctx, (await ctx.db.get(session._id))!);
    return;
  }
  const greeted = first && session.ahead[0]?.kind === "greeting";
  const [fresh] = greeted ? [] : await withTerms(ctx, session.learningProfileId, [exchange]);
  if (fresh) await rememberShared(ctx, session, fresh, now);
  await ctx.db.patch(session._id, {
    ...(fresh ? { ...afterWriting(session, fresh), ahead: [...session.ahead, fresh] } : {}),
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
    topics: [...new Set([...session.topics.slice(0, session.flow.topic + 1), ...memory.topics])].slice(0, ZONE_SESSION.keptTopics),
    ...(played ? { stretch: session.flow.stretch, playedAt: session.updatedAt } : {}),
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
    "zone.effort": session.flow.effort,
    "zone.stretch": session.flow.stretch,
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
