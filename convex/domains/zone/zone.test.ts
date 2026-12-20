import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { structuredOutput } from "../../platform/ai/service";
import { createTestAccount } from "../../platform/testing/account.fixture";
import type { ZoneTurnView } from "../../../shared/zone/model";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
vi.mock("../../platform/ai/image_generation", () => ({ generateImage: vi.fn().mockRejectedValue(new Error("offline")) }));
const generate = vi.mocked(structuredOutput);
const zone = api.domains.zone.interface;
const EVENING = new Date("2026-07-16T19:30:00Z").getTime();
const DAY = 86_400_000;

let written = 0;
const writerOutput = () => ({
  message: `Messaggio ${++written}, hai fame?`, messageInEnglish: `Message ${written}: are you hungry?`, face: "playful",
  replies: [
    { meaning: "Yes, starving", reply: "Sì, ho una fame da lupi.", word: "fame", wordInEnglish: "hunger", wrongWords: ["sonno", "freddo"], reaction: "Anch’io!", reactionInEnglish: "Me too!", reactionFace: "excited" },
    { meaning: "Maybe tomorrow", reply: "Magari domani.", word: "magari", wordInEnglish: "maybe", wrongWords: ["sempre", "mai"], reaction: "Va bene.", reactionInEnglish: "Okay.", reactionFace: "happy" },
    { meaning: "I stayed up late", reply: "Ieri ho fatto le ore piccole.", word: "", wordInEnglish: "", wrongWords: [], reaction: "Si vede!", reactionInEnglish: "It shows!", reactionFace: "playful", voice: "plain" },
  ].map((reply) => ({ voice: "plain", ...reply })),
});
const judged = {
  understood: true, language: "target", mistakes: ["fame is feminine"], better: "Ho una fame da lupi", why: "Fame is feminine: una fame.",
  usedWord: true, reply: "Allora mangia qualcosa!", replyInEnglish: "Then eat something!", face: "excited", learned: ["They cook late at night."],
};

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] }); vi.setSystemTime(EVENING); written = 0; generate.mockReset().mockImplementation(async (_s, _m, o) => (o.name === "zone_writer" ? writerOutput() : judged) as never); });
afterEach(() => vi.useRealTimers());

async function account() {
  const { t, learner, learningProfileId } = await createTestAccount({ now: EVENING });
  const profile = { learningProfileId };
  const view = () => learner.query(zone.session, profile).then((s) => s!);
  const background = async () => { await vi.advanceTimersByTimeAsync(1); await t.finishInProgressScheduledFunctions(); };
  const session = (id: Id<"zoneSessions">) => t.run((ctx) => ctx.db.get(id)).then((d) => d!);
  const setFlow = (id: Id<"zoneSessions">, changes: Partial<Doc<"zoneSessions">["flow"]>) =>
    t.run(async (ctx) => { await ctx.db.patch(id, { flow: { ...(await ctx.db.get(id))!.flow, ...changes } }); });
  const setAgenda = (id: Id<"zoneSessions">, agenda: Doc<"zoneSessions">["agenda"]) => t.run(async (ctx) => { await ctx.db.patch(id, { agenda }); });
  async function answer(how: "right" | "wrong" = "right", pick?: (now: ZoneTurnView) => number) {
    const current = await view();
    const now = current.now!;
    const at = { ...profile, sessionId: current.sessionId, turn: current.turn };
    const reply = now.closing ? now.replies[1]! : now.replies[pick?.(now) ?? Math.max(0, now.replies.findIndex((r) => r.gap))]!;
    const said = now.closing || now.say === "tap" || now.say === "write" || !reply.gap ? reply.text
      : now.say === "fill" ? (how === "right" ? reply.gap.word : reply.choices.find((c) => c !== reply.gap!.word)!)
        : (how === "right" ? reply.gap.word : "boh");
    await learner.mutation(zone.answer, { ...at, reply: now.closing ? "more" : reply.key, said, helped: false });
    await background();
  }
  async function opened() {
    await learner.mutation(zone.prepare, profile); await background();
    await learner.mutation(zone.open, profile); await background();
    const opened = await view();
    await setAgenda(opened.sessionId, { slots: [] });
    return opened;
  }
  return { t, learner, profile, learningProfileId, view, background, session, setFlow, setAgenda, answer, opened };
}

it("opens on taps, grades answers idempotently on the server, and closes on writer failure", async () => {
  const { learner, profile, view, background, answer, opened } = await account();
  const first = await opened();
  expect(first).toMatchObject({ status: "active", now: { say: "tap", focus: false, line: { text: "Messaggio 1, hai fame?" } } });
  const reply = first.now!.replies.find((c) => c.text === "Magari domani.")!;
  const submit = { ...profile, sessionId: first.sessionId, turn: first.turn, reply: reply.key, said: reply.text, helped: false };
  await Promise.all([learner.mutation(zone.answer, submit), learner.mutation(zone.answer, submit)]);
  await background();
  expect(await view()).toMatchObject({ answered: 1, turn: first.turn + 1, messages: [
    { from: "l2", text: "Messaggio 1, hai fame?" }, { from: "you", text: "Magari domani.", outcome: "right" }, { from: "l2", text: "Va bene." },
  ] });
  generate.mockRejectedValue(new Error("offline"));
  await answer();
  expect((await view()).now).toMatchObject({ closing: true });
});

it("teaches an item over a session: used in a reply, then recalled with one tap, then offered to save", async () => {
  const { t, learner, profile, learningProfileId, view, background, setAgenda, answer, opened } = await account();
  const first = await opened();
  await setAgenda(first.sessionId, { slots: [{ key: "ore-piccole", fresh: true, steps: ["use", "recall"], done: 0, at: -9 }] });
  const late = (now: ZoneTurnView) => Math.max(0, now.replies.findIndex((r) => r.text.includes("ore piccole")));
  let recall = await view();
  for (let count = 0; count < 8 && !recall.now?.focus; count += 1) {
    await answer("right", late);
    recall = await view();
  }
  expect(recall.now).toMatchObject({ focus: true, say: "fill", cue: "I stayed up late", replies: [{ gap: { word: "piccole" } }] });
  expect(recall.now!.replies[0]!.choices.toSorted()).toEqual(["basse", "corte", "piccole"]);
  await learner.mutation(zone.answer, { ...profile, sessionId: recall.sessionId, turn: recall.turn, reply: recall.now!.replies[0]!.key, said: "piccole", helped: false });
  await background();
  const traces = await t.run((ctx) => ctx.db.query("zoneTraces").withIndex("by_learningProfileId_and_at", (q) => q.eq("learningProfileId", learningProfileId)).collect());
  expect(traces.filter((trace) => trace.key === "ore-piccole").map((trace) => trace.event)).toEqual(["chose", "recalled"]);
  expect((await view()).newPhrase).toMatchObject({ text: "fare le ore piccole", translation: "to stay up very late" });
});

it("keeps the keyboard away after Sono a pezzi, however fast the taps", async () => {
  const { learner, profile, view, background, session, answer } = await account();
  await learner.mutation(zone.open, profile);
  const greeting = await view();
  const tired = greeting.now!.replies.find((reply) => reply.text === "Sono a pezzi.")!;
  await learner.mutation(zone.answer, { ...profile, sessionId: greeting.sessionId, turn: greeting.turn, reply: tired.key, said: tired.text, helped: false });
  await background();
  for (let count = 0; count < 5; count += 1) await answer();
  expect((await session(greeting.sessionId)).flow).toMatchObject({ effort: "tap", calm: true });
  expect((await view()).now?.say ?? "tap").toBe("tap");
});

it("promotes due terms only when typed from memory, and supports free-write judging and move-on", async () => {
  const { t, learner, profile, learningProfileId, view, background, setFlow, answer, opened } = await account();
  const termId = await t.run((ctx) => ctx.db.insert("terms", {
    learningProfileId, language: "it", term: "magari", termLower: "magari", meanings: [{ translation: "maybe", examples: [] }],
    favorite: false, status: 1, reviewCount: 3, lastReviewedAt: EVENING - 10 * DAY, createdAt: EVENING - 30 * DAY, updatedAt: EVENING - 10 * DAY,
  }));
  const first = await opened();
  await answer("right", (now) => now.replies.findIndex((r) => r.text === "Magari domani."));
  expect(await t.run((ctx) => ctx.db.get(termId))).toMatchObject({ status: 1 });
  await setFlow(first.sessionId, { effort: "keys", judge: false });
  await answer("right", (now) => now.replies.findIndex((r) => r.text === "Magari domani."));
  expect(await t.run((ctx) => ctx.db.get(termId))).toMatchObject({ status: 2, lastZoneSessionId: first.sessionId });
  expect(await view()).toMatchObject({ levelUps: [{ term: "magari", from: 1, to: 2 }] });

  await setFlow(first.sessionId, { judge: true });
  const writeTurn = await view();
  await learner.mutation(zone.answer, { ...profile, sessionId: writeTurn.sessionId, turn: writeTurn.turn, reply: writeTurn.now!.replies[0]!.key, said: "Ho un fame da lupi", helped: false });
  expect(await view()).toMatchObject({ now: null, waiting: { text: "Ho un fame da lupi" } });
  await background();
  await background();
  expect((await view()).messages.slice(-2)).toMatchObject([{ from: "you", outcome: "close", correction: "Ho una fame da lupi" }, { from: "l2", text: "Allora mangia qualcosa!" }]);
  expect(await t.run((ctx) => ctx.db.query("zoneMemories").first())).toMatchObject({ facts: ["They cook late at night."] });

  const moveTurn = await view();
  const at = { ...profile, sessionId: moveTurn.sessionId, turn: moveTurn.turn };
  await learner.mutation(zone.answer, { ...at, reply: moveTurn.now!.replies[0]!.key, said: "Ho un fame da lupi", helped: false });
  await learner.mutation(zone.moveOn, at);
  await background();
  expect(await view()).toMatchObject({ waiting: null, turn: moveTurn.turn + 1 });
});

it("credits one Battery evidence record per session and handles more/stop rest offers", async () => {
  const { t, learner, profile, view, setFlow, answer, opened } = await account();
  const before = (await opened()).battery!.now;
  for (let count = 0; count < 2; count += 1) await answer();
  expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toHaveLength(0);
  while ((await view()).answered < 6) await answer();
  expect(await t.run((ctx) => ctx.db.query("activityEvidence").collect())).toMatchObject([{ launchKind: "zone", credits: 1.5, attribution: "unplanned" }]);
  expect((await view()).battery!.now).toBeGreaterThan(before);
  const active = await view();
  await setFlow(active.sessionId, { restAt: active.answered + 1 });
  await answer();
  expect((await view()).now).toMatchObject({ closing: true, say: "tap", replies: [{ key: "stop" }, { key: "more" }] });
  await answer();
  expect((await view()).now).toMatchObject({ closing: false });
  await setFlow(active.sessionId, { restAt: (await view()).answered + 1 });
  await answer();
  const offer = await view();
  await learner.mutation(zone.answer, { ...profile, sessionId: offer.sessionId, turn: offer.turn, reply: "stop", said: offer.now!.replies[0]!.text, helped: false });
  expect(await learner.query(zone.session, { ...profile, sessionId: offer.sessionId })).toMatchObject({ status: "ended" });
  expect(await t.run((ctx) => ctx.db.query("zoneMemories").first())).toMatchObject({ sessions: 1, facts: [] });
});

it("closes idle sessions, wakes on a late answer, resumes within the expiry window, and never after Finish", async () => {
  const { t, learner, profile, view, session, answer, opened } = await account();
  await opened();
  await answer();
  const { sessionId, turn, now } = await view();
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await session(sessionId)).toMatchObject({ status: "ended", endReason: "idle" });
  const reply = now!.replies[0]!;
  await learner.mutation(zone.answer, { ...profile, sessionId, turn, reply: reply.key, said: reply.text, helped: false });
  expect(await session(sessionId)).toMatchObject({ status: "active", flow: { answered: 2 } });
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await learner.mutation(zone.open, profile)).toBe(sessionId);
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  vi.setSystemTime(EVENING + 5 * 3_600_000);
  expect(await learner.mutation(zone.open, profile)).not.toBe(sessionId);
  const fresh = await learner.mutation(zone.open, profile);
  await learner.mutation(zone.finish, { ...profile, sessionId: fresh });
  expect(await learner.mutation(zone.open, profile)).not.toBe(fresh);
});

it("isolates a learner's Zone session from other identities", async () => {
  const mine = await account();
  const { sessionId, turn, now } = await mine.opened();
  const stranger = mine.t.withIdentity({ subject: "someone-else", tokenIdentifier: "test|someone-else" });
  await expect(stranger.query(zone.session, { ...mine.profile, sessionId })).rejects.toThrow();
  await expect(stranger.mutation(zone.answer, { ...mine.profile, sessionId, turn, reply: now!.replies[0]!.key, said: "x", helped: false })).rejects.toThrow();
});
