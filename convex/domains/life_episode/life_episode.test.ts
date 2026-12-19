import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { api } from "../../_generated/api";
import { structuredOutput } from "../../platform/ai/service";
import { createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import { TEST_NOW } from "../../platform/testing/test_clock.fixture";
import { resolveCoachSurfaceContext } from "../coaching/surface_context";
import { createWorldNavigation } from "../../../shared/life-episode/navigation";
import { italianWorld as pack } from "../../../shared/life-episode/packs/italian_world";
import type { LifeGameEvent, LifeGameState, LifeTurnResult } from "../../../shared/life-episode/game_model";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));
const generate = vi.mocked(structuredOutput);
const life = api.domains.life_episode;
const navigation = createWorldNavigation(pack);

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] }); vi.setSystemTime(TEST_NOW); generate.mockReset(); });
afterEach(() => vi.useRealTimers());

const walk = (state: LifeGameState, placeId: string): LifeGameEvent[] =>
  navigation.route(state.playerPos, pack.venues.find(v => v.id === placeId)!.entrance).map(position => ({ type: "move_to", position }));
const stateOf = (save: { stateJson: string }) => JSON.parse(save.stateJson) as LifeGameState;
const npcReply = (speakerId: string, details: Partial<LifeTurnResult> = {}): LifeTurnResult => ({
  npcLines: [{ speakerId, text: "Va bene, ci vediamo domani!", translation: "All right, see you tomorrow!" }],
  learnerMove: "confirm", facts: [], proposedOutcome: null, npcMood: "warm", languageNote: null, situation: null, ...details,
});

async function lifeFixture(role: "admin" | "learner" = "admin") {
  const { t, learner, learningProfileId } = await createTestAccount({ role, accessMode: role === "admin" ? "unrestricted" : "standard", now: TEST_NOW });
  const args = { learningProfileId, packId: pack.id };
  const start = () => learner.mutation(life.interface.initGame, { ...args, name: "Alex", avatar: "female" });
  const load = () => learner.query(life.interface.loadState, args);
  const checkpoint = (save: { version: number }, events: LifeGameEvent[]) =>
    learner.mutation(life.interface.syncCheckpoint, { ...args, version: save.version, eventsJson: JSON.stringify(events) });
  const turnArgs = (save: { stateJson: string; version: number }, turnId: string, utterance: string, greeting = false) =>
    ({ ...args, version: save.version, turnId, utterance, greeting, dialogueId: stateOf(save).dialogue!.id });
  const talk = (input: ReturnType<typeof turnArgs>) => learner.action(life.actions_interface.talkTurn, input);
  return { t, learner, args, start, load, checkpoint, turnArgs, talk };
}

it("guards profile and pack access, initializes once, and fences checkpoints by version", async () => {
  const game = await lifeFixture("learner");
  expect(await game.load()).toMatchObject({ save: null, canTalk: true, languageBattery: 0 });
  const other = await seedTestAccount(game.t, { subject: "other", role: "learner", seedEntitlement: false, now: TEST_NOW });
  await expect(game.learner.query(life.interface.loadState, { ...game.args, learningProfileId: other.learningProfileId })).rejects.toThrow("Learning profile not found");
  await expect(game.learner.query(life.interface.loadState, { ...game.args, packId: "other-pack" })).rejects.toThrow("Life pack unavailable");
  const initialized = await game.start();
  expect(await game.start()).toEqual(initialized);
  const moved = await game.checkpoint(initialized, walk(stateOf(initialized), "mercato"));
  expect(stateOf(moved).placeId).toBe("mercato");
  await expect(game.checkpoint(initialized, [{ type: "rest_new_day" }])).rejects.toThrow("LIFE_VERSION_CONFLICT");
  await expect(game.checkpoint(moved, [{ type: "npc_greeting", dialogueId: "forged", result: npcReply("rita") }])).rejects.toThrow("Invalid Life checkpoint event");
  await game.checkpoint(moved, [{ type: "open_free_talk", characterId: "rita" }]);
  expect(generate).not.toHaveBeenCalled();
});

it("fences pending turns and completes a mission with a retryable receipt and single charge", async () => {
  const game = await lifeFixture();
  const initialized = await game.start();
  const initial = stateOf(initialized);
  const market = await game.checkpoint(initialized, [...walk(initial, "mercato"), { type: "open_mission_dialogue", missionId: "market-shopping" }]);
  const run = initial.board.find(item => item.missionId === "market-shopping")!;
  generate.mockResolvedValueOnce(npcReply("rita", { facts: ["produce_requested", "quantity_given", "herb_requested", "price_agreed"], proposedOutcome: "agreed" }));
  const first = await game.talk(game.turnArgs(market, "market-1", `Vorrei ${run.parameters.quantity} di ${run.parameters.produce}.`));
  expect(stateOf(first)).toMatchObject({ walletCents: initial.walletCents, dialogue: { stageIndex: 1, run: { status: "available" } } });

  const confirm = game.turnArgs(first, "market-2", `Vanno bene ${run.parameters.price} euro.`);
  let resolveReply!: (value: LifeTurnResult) => void;
  let markGenerating!: () => void;
  const generating = new Promise<void>(resolve => { markGenerating = resolve; });
  generate.mockImplementationOnce(async () => { markGenerating(); return await new Promise<LifeTurnResult>(resolve => { resolveReply = resolve; }); });
  const submitted = game.talk(confirm);
  await generating;
  await expect(game.talk(confirm)).rejects.toThrow("LIFE_TURN_PENDING");
  await expect(game.checkpoint(first, [{ type: "close_dialogue" }])).rejects.toThrow("LIFE_TURN_PENDING");
  resolveReply(npcReply("rita", { facts: ["price_agreed"], proposedOutcome: "agreed" }));
  const finished = await submitted;
  expect(await game.talk(confirm)).toEqual(finished);
  await expect(game.talk({ ...confirm, utterance: "Non va bene." })).rejects.toThrow("Turn ID already used");
  expect(generate).toHaveBeenCalledTimes(2);
  expect(stateOf(finished)).toMatchObject({ walletCents: initial.walletCents - run.costCents, completedMissionIdsToday: ["market-shopping"] });
  await game.t.run(async ctx => {
    expect(await ctx.db.query("lifeMissionRuns").collect()).toMatchObject([{ status: "completed", outcome: "agreed", receipts: [{ turnId: "market-1" }, { turnId: "market-2" }] }]);
    expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 2 }]);
  });
});

it("deduplicates transfer observations across mission turn retries", async () => {
  const game = await lifeFixture();
  const missionId = "morning_states_chat";
  let save = await game.start();
  for (let day = 1; day < 24 && !stateOf(save).board.some(run => run.missionId === missionId); day++) save = await game.checkpoint(save, [{ type: "rest_new_day" }]);
  const open = await game.checkpoint(save, [...walk(stateOf(save), "bar_aurora"), { type: "open_mission_dialogue", missionId }]);
  const observations = () => game.t.run(ctx => ctx.db.query("learnerOutcomes")
    .withIndex("by_learningProfileId_and_attemptedAt", q => q.eq("learningProfileId", game.args.learningProfileId)).take(2));
  generate.mockResolvedValueOnce(npcReply("matteo", { proposedOutcome: "agreed" }));
  const incomplete = await game.talk(game.turnArgs(open, "morning-1", "Ciao, Matteo!"));
  expect(await observations()).toEqual([]);
  generate.mockResolvedValueOnce(npcReply("matteo", { facts: ["state_shared"], proposedOutcome: "agreed" }));
  const reply = game.turnArgs(incomplete, "morning-2", "Non c’è male, ho ancora sonno.");
  const complete = await game.talk(reply);
  expect(await game.talk(reply)).toEqual(complete);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(await observations()).toMatchObject([{ source: "life", sourceSessionId: reply.dialogueId, sourceTurnId: reply.turnId, outcomeKey: "it:morning_states", result: "met" }]);
});

it("grounds free-talk memories, verifies L2 Tutor context, and deduplicates concurrent phrase saves", async () => {
  const game = await lifeFixture();
  const started = await game.start();
  const open = await game.checkpoint(started, [...walk(stateOf(started), "bar_aurora"), { type: "open_free_talk", characterId: "matteo" }]);
  generate.mockRejectedValueOnce(new Error("Provider unavailable")).mockResolvedValueOnce(npcReply("matteo"));
  await expect(game.talk(game.turnArgs(open, "greeting", "", true))).rejects.toThrow("Provider unavailable");
  const greeted = await game.talk(game.turnArgs(open, "greeting", "", true));
  generate.mockResolvedValueOnce(npcReply("matteo", { facts: ["price_agreed"], proposedOutcome: "agreed" }));
  const firstChat = await game.talk(game.turnArgs(greeted, "chat-1", "Nel tempo libero faccio fotografia."));
  expect(JSON.parse(firstChat.resultJson)).toMatchObject({ facts: [], proposedOutcome: null });
  generate.mockResolvedValueOnce(npcReply("matteo"));
  const secondChat = await game.talk(game.turnArgs(firstChat, "chat-2", "Domani torno a mostrarti le foto."));
  const coached = await game.t.run(async ctx => await resolveCoachSurfaceContext(ctx, (await ctx.db.get(game.args.learningProfileId))!, {
    kind: "life", packId: pack.id, placeId: "farmacia", characterId: "ada", clockLabel: "99:00", recentLine: "Invented line",
  }));
  expect(coached.facts.join(" ")).toContain("Bar Aurora");
  expect(JSON.stringify(coached)).not.toContain("Invented line");
  generate.mockResolvedValueOnce({ candidates: [
    { kind: "fact", text: "Enjoys photography", evidence: "faccio fotografia", salience: 2 },
    { kind: "fact", text: "Works at the station", evidence: "lavoro alla stazione", salience: 2 },
  ] });
  await game.checkpoint(secondChat, [{ type: "close_dialogue" }]);
  await game.t.finishAllScheduledFunctions(vi.runAllTimers);
  expect((await game.load()).memories.matteo.factsCount).toBe(1);

  const phrase = { learningProfileId: game.args.learningProfileId, text: "Al banco", translation: "At the counter", contextSentence: "Prendo il caffè al banco.", sourceLabel: "Bar Aurora" };
  const [first, second] = await Promise.all([game.learner.mutation(life.interface.savePhrase, phrase), game.learner.mutation(life.interface.savePhrase, { ...phrase, text: "  al banco  " })]);
  expect(first.termId).toBe(second.termId);
  expect(Number(first.created) + Number(second.created)).toBe(1);
});

it("enforces wall-clock elapsed time and the 30-minute daily active cap", async () => {
  const game = await lifeFixture();
  let saved = await game.checkpoint(await game.start(), [{ type: "tick", ms: 30_000 }]);
  expect(saved.todayEngagement.activeSeconds).toBe(0);
  saved = await game.checkpoint(saved, [{ type: "rest_new_day" }]);
  for (let index = 0; index < 60; index++) {
    const current = stateOf(saved);
    const events: LifeGameEvent[] = current.pendingCall ? [{ type: "dismiss_call", eventId: current.pendingCall.eventId }] : [];
    events.push({ type: "tick", ms: 30_000 });
    vi.setSystemTime(TEST_NOW + (index + 1) * 30_000);
    saved = await game.checkpoint(saved, events);
  }
  expect((await game.load()).todayEngagement).toEqual({ activeSeconds: 1800, missionsCompleted: 0, freeTalkTurns: 0, batteryGainEstimate: 50 });
  vi.setSystemTime(TEST_NOW + 2_000_000);
  const extra = await game.checkpoint(await game.checkpoint(saved, [{ type: "rest_new_day" }]), [{ type: "tick", ms: 60_000 }]);
  expect(extra.todayEngagement.activeSeconds).toBe(1800);
  await game.t.run(async ctx => { expect(await ctx.db.query("activityEvidence").collect()).toMatchObject([{ sourceKind: "life_session", launchKind: "life", credits: 8 }]); });
});
