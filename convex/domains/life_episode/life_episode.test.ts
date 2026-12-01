import type { ApiFromModules } from "convex/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { FEATURES } from "../../../src/constants/features";
import { api } from "../../_generated/api";
import { structuredOutput } from "../../platform/ai/service";
import { TEST_LOCAL_DATE, TEST_NOW } from "../../platform/testing/test_clock.fixture";
import { createCoachAccessFixture } from "../coach_access/access_claims.fixture";
import { resolveCoachSurfaceContext } from "../coaching/surface_context";
import { createWorldNavigation } from "../../../src/domains/life-episode/navigation";
import { italianWorld as pack } from "../../../src/domains/life-episode/packs/italian-world";
import type { LifeGameEvent, LifeGameState, LifeTurnResult } from "../../../src/domains/life-episode/game-model";

vi.mock("../../platform/ai/service", () => ({ structuredOutput: vi.fn() }));

const generate = vi.mocked(structuredOutput);
const life = (api as typeof api & ApiFromModules<{
  "domains/life_episode/interface": typeof import("./interface");
}>).domains.life_episode;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(TEST_NOW);
  generate.mockReset();
});
afterEach(() => vi.useRealTimers());

const navigation = createWorldNavigation(pack);
function walk(state: LifeGameState, placeId: string): LifeGameEvent[] {
  const venue = pack.venues.find(venue => venue.id === placeId)!;
  return navigation.route(state.playerPos, venue.entrance).map(position => ({ type: "move_to", position }));
}

function npcReply(characterId: string, details: Partial<LifeTurnResult> = {}): LifeTurnResult {
  return {
    npcLines: [{ speakerId: characterId, text: "Va bene, ci vediamo domani!", translation: "All right, see you tomorrow!" }],
    learnerMove: "confirm", facts: [], proposedOutcome: null, npcMood: "warm", languageNote: null, situation: null,
    ...details,
  };
}

async function lifeFixture(role: "admin" | "learner" = "admin") {
  const { t, learningProfileId } = await createCoachAccessFixture(role);
  const args = { learningProfileId, packId: pack.id, localDate: TEST_LOCAL_DATE, timeZone: "UTC" };
  const start = () => t.mutation(life.interface.initGame, { ...args, name: "Alex", avatar: "female" });
  const load = () => t.query(life.interface.loadState, args);
  const checkpoint = (save: { version: number }, events: LifeGameEvent[]) => t.mutation(life.interface.syncCheckpoint, {
    ...args, version: save.version, eventsJson: JSON.stringify(events),
  });
  function turnArgs(save: { stateJson: string; version: number }, turnId: string, utterance: string, greeting = false) {
    return { ...args, version: save.version, turnId, utterance, greeting, dialogueId: stateOf(save).dialogue!.id };
  }
  const talk = (args: ReturnType<typeof turnArgs>) => t.action(life.actions_interface.talkTurn, args);
  return { t, args, start, load, checkpoint, turnArgs, talk };
}

function stateOf(save: { stateJson: string }) {
  return JSON.parse(save.stateJson) as LifeGameState;
}

it("guards the owning profile and pack, initializes only once, and validates checkpoints against the save version", async () => {
  const game = await lifeFixture("learner");
  expect(await game.load()).toMatchObject({ save: null, canTalk: true, languageBattery: 0 });
  const foreignProfileId = await game.t.run(async ctx => {
    const userId = await ctx.db.insert("users", {
      role: "learner", tokenIdentifier: "test|other", clerkUserId: "other", createdAt: TEST_NOW, updatedAt: TEST_NOW,
    });
    return await ctx.db.insert("learningProfiles", {
      userId, language: "it", setupStatus: "completed", createdAt: TEST_NOW, updatedAt: TEST_NOW,
    });
  });
  await expect(game.t.query(life.interface.loadState, {
    ...game.args, learningProfileId: foreignProfileId,
  })).rejects.toThrow("Learning profile not found");
  await expect(game.t.query(life.interface.loadState, { ...game.args, packId: "other-pack" })).rejects.toThrow("Life pack unavailable");

  const initialized = await game.start();
  expect(await game.start()).toEqual(initialized);
  expect(stateOf(initialized)).toMatchObject({ name: "Alex", avatar: "female", day: 1, phase: "exploring" });
  const moved = await game.checkpoint(initialized, walk(stateOf(initialized), "mercato"));
  expect(stateOf(moved).placeId).toBe("mercato");
  await expect(game.checkpoint(initialized, [{ type: "rest_new_day" }])).rejects.toThrow("LIFE_VERSION_CONFLICT");
  await expect(game.checkpoint(moved, [{
    type: "npc_greeting", dialogueId: "forged", result: npcReply("rita"),
  }])).rejects.toThrow("Invalid Life checkpoint event");
  const dialogue = await game.checkpoint(moved, [{ type: "open_free_talk", characterId: "rita" }]);
  const mutableFeatures = FEATURES as { CALENDAR_GATED_ACCESS_ENABLED: boolean };
  const prevCalendar = mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED;
  mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = true;
  try {
    expect(await game.load()).toMatchObject({ canTalk: false });
    await expect(game.talk(game.turnArgs(dialogue, "no-access", "Buongiorno!"))).rejects.toThrow("COACH_CAPABILITY_UNAVAILABLE");
  } finally {
    mutableFeatures.CALENDAR_GATED_ACCESS_ENABLED = prevCalendar;
  }
  expect(generate).not.toHaveBeenCalled();
});

it("completes a mission only after its required facts and saves a retryable receipt with one charge", async () => {
  const game = await lifeFixture();
  const initialized = await game.start();
  const initial = stateOf(initialized);
  const market = await game.checkpoint(initialized, [
    ...walk(initial, "mercato"), { type: "open_mission_dialogue", missionId: "market-shopping" },
  ]);
  const marketRun = initial.board.find(run => run.missionId === "market-shopping")!;
  const request = `Vorrei ${marketRun.parameters.quantity} di ${marketRun.parameters.produce} e un mazzetto di ${marketRun.parameters.herb}.`;
  generate.mockResolvedValueOnce(npcReply("rita", {
    facts: ["produce_requested", "quantity_given", "herb_requested", "price_agreed"], proposedOutcome: "agreed",
  }));
  const first = await game.talk(game.turnArgs(market, "market-1", request));
  expect(stateOf(first).dialogue).toMatchObject({ stageIndex: 1, run: { status: "available" } });
  expect(stateOf(first).walletCents).toBe(initial.walletCents);

  const confirm = game.turnArgs(first, "market-2", `Vanno bene ${marketRun.parameters.price} euro.`);
  let resolveReply!: (value: LifeTurnResult) => void;
  let markGenerating!: () => void;
  const generating = new Promise<void>(resolve => { markGenerating = resolve; });
  generate.mockImplementationOnce(async () => {
    markGenerating();
    return await new Promise<LifeTurnResult>(resolve => { resolveReply = resolve; });
  });
  const submitted = game.talk(confirm);
  await generating;
  await expect(game.talk(confirm)).rejects.toThrow("LIFE_TURN_PENDING");
  await expect(game.checkpoint(first, [{ type: "close_dialogue" }])).rejects.toThrow("LIFE_TURN_PENDING");
  resolveReply(npcReply("rita", { facts: ["price_agreed"], proposedOutcome: "agreed" }));
  const finished = await submitted;
  expect(await game.talk(confirm)).toEqual(finished);
  await expect(game.talk({ ...confirm, utterance: "Non va bene." })).rejects.toThrow("Turn ID already used");
  expect(generate).toHaveBeenCalledTimes(2);
  expect(stateOf(finished).walletCents).toBe(initial.walletCents - marketRun.costCents);
  expect(stateOf(finished).completedMissionIdsToday).toEqual(["market-shopping"]);
  expect((await game.load()).todayEngagement.missionsCompleted).toBe(1);
  await game.t.run(async ctx => {
    const runs = await ctx.db.query("lifeMissionRuns").collect();
    expect(runs).toMatchObject([{ status: "completed", outcome: "agreed", receipts: [{ turnId: "market-1" }, { turnId: "market-2" }] }]);
    expect(await ctx.db.query("lifeCharacterMemories").collect()).toMatchObject([{ characterId: "rita", meetings: 1, facts: [{ salience: 2 }] }]);
    expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 2 }]);
  });
  expect(generate.mock.calls[0]?.[1]).toEqual(expect.arrayContaining([
    expect.objectContaining({ content: expect.stringContaining('"clock":"08:00"') }),
  ]));
});

it("records one transfer observation when a Borgo mission completes and its turn is retried", async () => {
  const game = await lifeFixture();
  const missionId = "morning_states_chat";
  let save = await game.start();
  for (let day = 1; day < 24 && !stateOf(save).board.some(run => run.missionId === missionId); day++) {
    save = await game.checkpoint(save, [{ type: "rest_new_day" }]);
  }
  const open = await game.checkpoint(save, [
    ...walk(stateOf(save), "bar_aurora"), { type: "open_mission_dialogue", missionId },
  ]);
  const observations = () => game.t.run(ctx => ctx.db.query("learnerOutcomes")
    .withIndex("by_learningProfileId_and_attemptedAt", q => q.eq("learningProfileId", game.args.learningProfileId)).take(2));
  generate.mockResolvedValueOnce(npcReply("matteo", { proposedOutcome: "agreed" }));
  const incomplete = await game.talk(game.turnArgs(open, "morning-1", "Ciao, Matteo!"));
  expect(await observations()).toEqual([]);

  generate.mockResolvedValueOnce(npcReply("matteo", { facts: ["state_shared"], proposedOutcome: "agreed" }));
  const reply = game.turnArgs(incomplete, "morning-2", "Non c’è male, ho ancora sonno.");
  const complete = await game.talk(reply);
  expect(stateOf(complete).completedMissionIdsToday).toEqual([missionId]);
  expect(await game.talk(reply)).toEqual(complete);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(await observations()).toMatchObject([{
    learningProfileId: game.args.learningProfileId, source: "life", sourceSessionId: reply.dialogueId,
    sourceTurnId: reply.turnId, outcomeKey: "it:morning_states", criterionKey: "state_check_in",
    variantKey: "borgo_morning_piazza", rubricVersion: 1, attemptedAt: TEST_NOW,
    promptModality: "written", responseModality: "typed", support: "none", result: "met",
  }]);
});

it("remembers grounded free talk after close and gives L2 Tutor verified scene context", async () => {
  const game = await lifeFixture();
  const initialized = await game.start();
  const open = await game.checkpoint(initialized, [
    ...walk(stateOf(initialized), "bar_aurora"), { type: "open_free_talk", characterId: "matteo" },
  ]);
  const greetingArgs = game.turnArgs(open, "greeting", "", true);
  generate.mockRejectedValueOnce(new Error("Provider unavailable")).mockResolvedValueOnce(npcReply("matteo"));
  await expect(game.talk(greetingArgs)).rejects.toThrow("Provider unavailable");
  const greeted = await game.talk(greetingArgs);
  expect(stateOf(greeted).dialogue).toMatchObject({ greeted: true, turn: 0 });

  generate.mockResolvedValueOnce(npcReply("matteo", {
    facts: ["price_agreed"], proposedOutcome: "agreed",
    languageNote: { learnerSaid: "faccio fotografia", better: "mi piace fare foto", why: "A more natural way to express a hobby." },
  }));
  const first = await game.talk(game.turnArgs(greeted, "chat-1", "Nel tempo libero faccio fotografia."));
  expect(JSON.parse(first.resultJson)).toMatchObject({ facts: [], proposedOutcome: null, languageNote: { learnerSaid: "faccio fotografia" } });

  generate.mockResolvedValueOnce(npcReply("matteo"));
  const second = await game.talk(game.turnArgs(first, "chat-2", "Domani torno a mostrarti le foto."));
  const coached = await game.t.run(async ctx => await resolveCoachSurfaceContext(ctx, (await ctx.db.get(game.args.learningProfileId))!, {
    kind: "life", packId: pack.id, placeId: "farmacia", characterId: "ada", clockLabel: "99:00", recentLine: "Invented line",
  }));
  const facts = coached.facts.join(" ");
  expect(facts).toContain("Bar Aurora");
  expect(facts).toContain("Matteo");
  expect(facts).toContain("08:00");
  expect(facts).toContain("recognized");
  expect(coached.material).toEqual(expect.arrayContaining([
    expect.objectContaining({ text: expect.stringContaining("ci vediamo domani") }),
  ]));
  expect(JSON.stringify(coached)).not.toContain("Invented line");

  generate.mockResolvedValueOnce({ candidates: [
    { kind: "fact", text: "Enjoys photography", evidence: "faccio fotografia", salience: 2 },
    { kind: "thread", text: "Plans to show photos tomorrow", evidence: "Domani torno a mostrarti le foto", salience: 1 },
    { kind: "fact", text: "Works at the station", evidence: "lavoro alla stazione", salience: 2 },
  ] });
  const closed = await game.checkpoint(second, [{ type: "close_dialogue" }]);
  expect(closed.todayEngagement).toMatchObject({ missionsCompleted: 0, freeTalkTurns: 2 });
  await game.t.finishAllScheduledFunctions(vi.runAllTimers);
  await game.t.run(async ctx => {
    expect(await ctx.db.query("lifeMissionRuns").collect()).toMatchObject([{ mode: "free_talk", status: "closed", memoryStatus: "done" }]);
    expect(await ctx.db.query("lifeCharacterMemories").collect()).toMatchObject([{
      characterId: "matteo", meetings: 1,
      facts: [{ text: "Enjoys photography" }],
      openThreads: [{ text: "Plans to show photos tomorrow" }],
    }]);
    expect(await ctx.db.query("aiUsage").collect()).toMatchObject([{ kind: "roleplay_turn", count: 3 }]);
  });
  expect((await game.load()).memories.matteo.factsCount).toBe(1);
  const reopened = await game.checkpoint(closed, [{ type: "open_free_talk", characterId: "matteo" }]);
  generate.mockResolvedValueOnce(npcReply("matteo"));
  await game.talk(game.turnArgs(reopened, "new-meeting", "", true));
  expect(generate.mock.lastCall?.[1]).toEqual(expect.arrayContaining([
    expect.objectContaining({ content: expect.stringContaining("Enjoys photography") }),
  ]));
});

it("deduplicates concurrent phrase saves in the Term Library", async () => {
  const game = await lifeFixture();
  const args = {
    learningProfileId: game.args.learningProfileId, text: "Al banco", translation: "At the counter",
    contextSentence: "Prendo il caffè al banco.", sourceLabel: "Bar Aurora",
  };
  const [first, second] = await Promise.all([
    game.t.mutation(life.interface.savePhrase, args),
    game.t.mutation(life.interface.savePhrase, { ...args, text: "  al banco  " }),
  ]);
  expect(first.termId).toBe(second.termId);
  expect(Number(first.created) + Number(second.created)).toBe(1);
  await game.t.run(async ctx => {
    expect(await ctx.db.get(first.termId)).toMatchObject({
      language: "it", termLower: "al banco", notes: "Bar Aurora",
      meanings: [{ translation: "At the counter", examples: [{ text: args.contextSentence }] }],
    });
  });
});

it("credits 30 active minutes from exploration and off-mission time, with elapsed time and a daily cap", async () => {
  const game = await lifeFixture();
  let saved = await game.start();
  const unearned = await game.checkpoint(saved, [{ type: "tick", ms: 30_000 }]);
  expect(unearned.todayEngagement.activeSeconds).toBe(0);
  // Rest at home to restore the world clock after the unearned tick.
  saved = await game.checkpoint(unearned, [{ type: "rest_new_day" }]);
  for (let index = 0; index < 60; index++) {
    const current = stateOf(saved);
    const events: LifeGameEvent[] = current.pendingCall
      ? [{ type: "dismiss_call", eventId: current.pendingCall.eventId }]
      : [];
    if (index === 10) events.push(...walk(current, "bar_aurora"), { type: "open_free_talk", characterId: "matteo" });
    events.push({ type: "tick", ms: 30_000 });
    vi.setSystemTime(TEST_NOW + (index + 1) * 30_000);
    saved = await game.checkpoint(saved, events);
  }
  const loaded = await game.load();
  expect(loaded.todayEngagement).toEqual({ activeSeconds: 1800, missionsCompleted: 0, freeTalkTurns: 0, batteryGainEstimate: 50 });
  expect(loaded.languageBattery).toBeGreaterThanOrEqual(48);
  expect(loaded.languageBattery).toBeLessThanOrEqual(52);
  const closed = await game.checkpoint(saved, [{ type: "close_dialogue" }, { type: "rest_new_day" }]);
  vi.setSystemTime(TEST_NOW + 2_000_000);
  const extra = await game.checkpoint(closed, [{ type: "tick", ms: 60_000 }]);
  expect(extra.todayEngagement.activeSeconds).toBe(1800);
  await game.t.run(async ctx => {
    expect(await ctx.db.query("activityEvidence").collect()).toMatchObject([{
      sourceKind: "life_session", launchKind: "life", family: "production", attribution: "unplanned", credits: 8,
    }]);
  });
});
