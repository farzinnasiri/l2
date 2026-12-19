import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../_generated/api";
import type { Doc, Id } from "../../_generated/dataModel";
import { structuredOutput } from "../../platform/ai/service";
import { createTestAccount } from "../../platform/testing/account.fixture";
import type { ZoneTurnView } from "../../../shared/zone/model";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
const generate = vi.mocked(structuredOutput);
const zone = api.domains.zone.interface;
const EVENING = new Date("2026-07-16T19:30:00Z").getTime();
const DAY = 86_400_000;

let written = 0;
const writerOutput = () => ({
  message: `Messaggio ${++written}: hai fame?`, messageInEnglish: `Message ${written}: are you hungry?`, face: "playful",
  replies: [
    { meaning: "Yes, starving", reply: "Sì, ho una fame da lupi.", word: "fame", wordInEnglish: "hunger", wrongWords: ["sonno", "freddo"], reaction: "Anch’io!", reactionInEnglish: "Me too!", reactionFace: "excited" },
    { meaning: "Maybe tomorrow", reply: "Magari domani.", word: "magari", wordInEnglish: "maybe", wrongWords: ["sempre", "mai"], reaction: "Va bene.", reactionInEnglish: "Okay.", reactionFace: "happy" },
    { meaning: "A little", reply: "Un po’.", word: "", wordInEnglish: "", wrongWords: [], reaction: "Capito.", reactionInEnglish: "Got it.", reactionFace: "happy" },
  ],
  learned: ["They like pasta late at night."],
});
const judged = {
  understood: true, language: "target", mistakes: ["fame is feminine"], better: "Ho una fame da lupi", why: "Fame is feminine: una fame.",
  usedWord: true, reply: "Allora mangia qualcosa!", replyInEnglish: "Then eat something!", face: "excited",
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
    return await view();
  }
  return { t, learner, profile, learningProfileId, view, background, session, setFlow, answer, opened };
}

it("prepares an exchange, grades answers idempotently on the server, tracks misses, and closes on writer failure", async () => {
  const { learner, profile, view, background, session, answer, opened } = await account();
  const first = await opened();
  expect(first).toMatchObject({ status: "active", now: { say: "fill", line: { text: "Messaggio 1: hai fame?" } } });
  const reply = first.now!.replies.find((c) => c.text === "Magari domani.")!;
  const submit = { ...profile, sessionId: first.sessionId, turn: first.turn, reply: reply.key, said: reply.gap!.word, helped: false };
  await Promise.all([learner.mutation(zone.answer, submit), learner.mutation(zone.answer, submit)]);
  await background();
  expect(await view()).toMatchObject({ answered: 1, turn: first.turn + 1, messages: [
    { from: "l2", text: "Messaggio 1: hai fame?" }, { from: "you", text: "Magari domani.", outcome: "right" }, { from: "l2", text: "Va bene." },
  ] });
  await answer("wrong", (now) => now.replies.findIndex((c) => c.text === "Sì, ho una fame da lupi."));
  expect((await view()).messages.find((m) => m.outcome === "miss")).toMatchObject({ correction: "Sì, ho una fame da lupi.", word: { text: "fame", saved: false } });
  expect((await session(first.sessionId)).missedWords).toContain("fame");
  generate.mockRejectedValue(new Error("offline"));
  await answer();
  expect((await view()).now).toMatchObject({ closing: true });
});

it("promotes due terms only when typed from memory, and supports free-write judging and move-on", async () => {
  const { t, learner, profile, learningProfileId, view, background, setFlow, answer, opened } = await account();
  const termId = await t.run((ctx) => ctx.db.insert("terms", {
    learningProfileId, language: "it", term: "magari", termLower: "magari", meanings: [{ translation: "maybe", examples: [] }],
    favorite: false, status: 1, reviewCount: 3, lastReviewedAt: EVENING - 10 * DAY, createdAt: EVENING - 30 * DAY, updatedAt: EVENING - 10 * DAY,
  }));
  const first = await opened();
  await setFlow(first.sessionId, { say: "tap" });
  await answer("right", (now) => now.replies.findIndex((r) => r.text === "Magari domani."));
  expect(await t.run((ctx) => ctx.db.get(termId))).toMatchObject({ status: 1 });
  await setFlow(first.sessionId, { say: "type" });
  await answer("right", (now) => now.replies.findIndex((r) => r.text === "Magari domani."));
  expect(await t.run((ctx) => ctx.db.get(termId))).toMatchObject({ status: 2, lastZoneSessionId: first.sessionId });
  expect(await view()).toMatchObject({ levelUps: [{ term: "magari", from: 1, to: 2 }] });

  await setFlow(first.sessionId, { say: "write" });
  const writeTurn = await view();
  await learner.mutation(zone.answer, { ...profile, sessionId: writeTurn.sessionId, turn: writeTurn.turn, reply: writeTurn.now!.replies[0]!.key, said: "Ho un fame da lupi", helped: false });
  expect(await view()).toMatchObject({ now: null, waiting: { text: "Ho un fame da lupi" } });
  await background();
  await background();
  expect((await view()).messages.slice(-2)).toMatchObject([{ from: "you", outcome: "close", correction: "Ho una fame da lupi" }, { from: "l2", text: "Allora mangia qualcosa!" }]);

  await setFlow(first.sessionId, { say: "write" });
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
  expect(await t.run((ctx) => ctx.db.query("zoneMemories").first())).toMatchObject({ sessions: 1, facts: ["They like pasta late at night."] });
});

it("closes idle sessions, wakes on a late answer, and resumes only within the expiry window", async () => {
  const { t, learner, profile, view, session, answer, opened } = await account();
  await opened();
  await answer();
  const { sessionId, turn, now } = await view();
  await t.finishAllScheduledFunctions(vi.runAllTimers);
  expect(await session(sessionId)).toMatchObject({ status: "ended", endReason: "idle" });
  const reply = now!.replies.find((c) => c.gap)!;
  await learner.mutation(zone.answer, { ...profile, sessionId, turn, reply: reply.key, said: reply.gap!.word, helped: false });
  expect(await session(sessionId)).toMatchObject({ status: "active", flow: { answered: 2 } });
  await learner.mutation(zone.finish, { ...profile, sessionId });
  vi.setSystemTime(EVENING + 3_600_000);
  expect(await learner.mutation(zone.open, profile)).toBe(sessionId);
  await learner.mutation(zone.finish, { ...profile, sessionId });
  vi.setSystemTime(EVENING + 5 * 3_600_000);
  expect(await learner.mutation(zone.open, profile)).not.toBe(sessionId);
});

it("isolates a learner's Zone session from other identities", async () => {
  const mine = await account();
  const { sessionId, turn, now } = await mine.opened();
  const stranger = mine.t.withIdentity({ subject: "someone-else", tokenIdentifier: "test|someone-else" });
  await expect(stranger.query(zone.session, { ...mine.profile, sessionId })).rejects.toThrow();
  await expect(stranger.mutation(zone.answer, { ...mine.profile, sessionId, turn, reply: now!.replies[0]!.key, said: "x", helped: false })).rejects.toThrow();
});
