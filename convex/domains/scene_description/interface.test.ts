import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import * as picture from "../../platform/ai/image_generation";
import * as expo from "../../platform/push/expo";
import * as planning from "./prompts/scene.prompt";
import * as lesson from "./prompts/lesson.prompt";
import * as photo from "./prompts/photo.prompt";
import { api, internal } from "../../_generated/api";
import schema from "../../schema";
import { collectLearningPlanState } from "../learning_plan/evidence";
import { localDateAt } from "../../platform/time/local_calendar";

const modules = import.meta.glob("/convex/**/*.*s");

async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: "test|scene-description",
      clerkUserId: "scene-description",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 2,
      persona: 1,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      createdAt: now,
      updatedAt: now,
    });
    const otherUserId = await ctx.db.insert("users", {
      tokenIdentifier: "test|other-scene-description",
      clerkUserId: "other-scene-description",
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("learningProfiles", {
      userId: otherUserId,
      language: "it",
      setupStatus: "completed",
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] },
      createdAt: now,
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return {
    t,
    learner: t.withIdentity({ tokenIdentifier: "test|scene-description" }),
    other: t.withIdentity({ tokenIdentifier: "test|other-scene-description" }),
    ...ids,
  };
}

describe("Scene Description session interface", () => {
  it("only accepts details for the current picture and never replaces an existing lookup with a late result", async () => {
    const { t, learner, learningProfileId } = await fixture();
    const coach = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const { session } = await learner.mutation(internal.domains.scene_description.interface.createPending, {
      coachSessionId: coach.id, clientRequestId: "café", style: "gouache",
      request: { language: "Italian", difficulty: "adaptive", complexity: "focused" },
    });
    const id = session!._id;
    const [imageStorageId, stale] = await t.run(async ctx => {
      const current = await ctx.storage.store(new Blob(["new"]));
      await ctx.db.patch(id, { status: "ready", imageStorageId: current });
      return [current, await ctx.storage.store(new Blob(["old"]))];
    });
    const details = [{ x: 0.6, y: 0.45, text: "il libro", meaning: "the book", phrase: "il libro aperto", translation: "the open book" }];
    const photo = internal.domains.scene_description.photo_interface;
    await t.mutation(photo.saveDetails, { id, imageStorageId: stale, details: [] });
    await t.mutation(photo.saveDetails, { id, imageStorageId, details });
    await t.mutation(photo.saveDetails, { id, imageStorageId, details: [] });
    expect(await t.query(photo.photoContext, { id, imageStorageId })).toBeNull();
    const scene = await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
    expect(scene.photoDetails).toEqual(details);
  });

  it("creates idempotently, stays owned, and only resolves while its mode is active", async () => {
    const { t, learner, other, learningProfileId } = await fixture();
    const coachSession = await learner.mutation(api.domains.coaching.interface.createGeneral, {
      learningProfileId,
    });
    const request = {
      coachSessionId: coachSession.id,
      clientRequestId: "scene-request-1",
      request: {
        topic: "a market",
        difficulty: "adaptive" as const,
        complexity: "layered" as const,
        language: "Italian",
      },
      style: "documentary" as const,
    };

    const first = await learner.mutation(internal.domains.scene_description.interface.createPending, request);
    const duplicate = await learner.mutation(internal.domains.scene_description.interface.createPending, request);

    expect(first.created).toBe(true);
    expect(duplicate.created).toBe(false);
    expect(duplicate.session?._id).toBe(first.session?._id);

    await expect(learner.query(api.domains.scene_description.interface.get, {
      sceneDescriptionSessionId: first.session!._id,
    })).resolves.toMatchObject({ status: "queued", imageUrl: null });
    await expect(other.query(api.domains.scene_description.interface.get, {
      sceneDescriptionSessionId: first.session!._id,
    })).rejects.toThrow("Scene Description Session not found");
    await expect(learner.query(api.domains.scene_description.interface.getForConversation, {
      generalConversationId: coachSession.generalConversationId!,
    })).resolves.toMatchObject({ _id: first.session!._id });

    await t.run(async (ctx) => {
      await ctx.db.patch(coachSession.id, { mode: "general" });
    });
    await expect(learner.query(api.domains.scene_description.interface.getForConversation, {
      generalConversationId: coachSession.generalConversationId!,
    })).resolves.toBeNull();
  });

  it("completes a planned scene activity only when the bounded session finishes", async () => {
    const { t, learner, userId, learningProfileId } = await fixture();
    const coachSession = await learner.mutation(api.domains.coaching.interface.createGeneral, {
      learningProfileId,
    });
    const learningActivityId = await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId,
        language: "it",
        localDate: "2026-08-09",
        timeZone: "Europe/Rome",
        status: "active",
        policyVersion: "test-scene-description",
        cycle: 0,
        swapUsed: false,
        supplementalAdded: false,
        createdAt: now,
        updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
        planId,
        learningProfileId,
        language: "it",
        ordinal: 0,
        cycle: 0,
        activityId: "describe_scene_work_office",
        family: "production",
        title: "Describe an office scene",
        detail: "Describe visible details.",
        reasonCode: "production_gap",
        status: "in_progress",
        launch: {
          kind: "scene_description",
          topic: "work and office life",
          difficulty: "adaptive",
          complexity: "layered",
        },
        availability: "coach_window",
        selectionScore: 1,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    });
    const created = await learner.mutation(internal.domains.scene_description.interface.createPending, {
      coachSessionId: coachSession.id,
      clientRequestId: "planned-scene-request",
      learningActivityId,
      request: {
        topic: "an office kitchen",
        difficulty: "adaptive",
        complexity: "layered",
        language: "Italian",
      },
      style: "cut_paper",
    });
    await t.run(async (ctx) => {
      await ctx.db.patch(created.session!._id, {
        status: "ready",
        turnCount: 0,
        authoredTurnCount: 0,
        closingState: "active",
      });
    });

    for (let index = 0; index < 10; index += 1) {
      await learner.mutation(internal.domains.scene_description.interface.appendTurn, {
        id: created.session!._id,
        clientTurnId: `description-${index}`,
        expectedTurnCount: index,
        learnerContent: "Vedo una donna in cucina.",
        coachContent: "Bene. Che cosa sta facendo?",
        modelDirection: "continue",
        learnerMove: "attempt",
      });
    }

    await expect(t.run((ctx) => ctx.db.get(learningActivityId))).resolves.toMatchObject({
      status: "in_progress",
    });

    await learner.mutation(api.domains.scene_description.interface.finish, {
      sceneDescriptionSessionId: created.session!._id,
    });

    await expect(t.run((ctx) => ctx.db.get(learningActivityId))).resolves.toMatchObject({
      status: "completed",
      sourceId: String(created.session!._id),
    });
    await expect(learner.query(api.domains.scene_description.interface.get, {
      sceneDescriptionSessionId: created.session!._id,
    })).resolves.toMatchObject({
      status: "completed",
      completionReason: "learner",
      turnCount: 10,
    });

    const now = Date.now();
    const learningState = await t.run((ctx) => collectLearningPlanState(ctx, {
      userId,
      learningProfileId,
      localDate: localDateAt(now, "Europe/Rome"),
      timeZone: "Europe/Rome",
      now,
    }));
    expect(learningState.daysSinceProduction).toBe(0);
    expect(learningState.heatmap.at(-1)).toBeGreaterThan(0);
  });

  const plan = {
    title: "Two people and a map", sceneSummary: "A woman points at a map.", imagePrompt: "map", altText: "Two people",
    visibleElements: ["a map"], languageOpportunities: ["actions"], openingQuestion: "Cosa sta facendo la donna?",
  };

  async function activeScene(request: { difficulty: "simple" | "adaptive"; length?: "quick" }) {
    const base = await fixture();
    const coachSession = await base.learner.mutation(api.domains.coaching.interface.createGeneral, {
      learningProfileId: base.learningProfileId,
    });
    const created = await base.learner.mutation(internal.domains.scene_description.interface.createPending, {
      coachSessionId: coachSession.id,
      clientRequestId: "teaching-scene",
      request: { ...request, complexity: "focused", language: "Italian" },
      style: "gouache",
    });
    const id = created.session!._id;
    const imageStorageId = await base.t.run((ctx) => ctx.storage.store(new Blob(["image"])));
    await base.learner.mutation(internal.domains.scene_description.interface.complete, {
      id, plan, imageStorageId, imageMediaType: "image/png", imageModel: "test",
    });
    let turns = 0;
    const say = async (learnerContent: string, coachContent: string, turn: Partial<{
      observations: { label: string; result: "missed" | "asked" | "explained" | "used_with_help" | "used_alone"; example?: string }[];
      learnerMove: "attempt" | "question" | "request" | "chat";
      sceneSupport: ("words" | "structure" | "sentence" | "correction" | "self_corrected")[];
      modelDirection: "continue" | "begin_closing" | "complete";
    }> = {}) => {
      const result = await base.learner.mutation(internal.domains.scene_description.interface.appendTurn, {
        id, clientTurnId: `turn-${turns}`, expectedTurnCount: turns, learnerContent, coachContent,
        learnerMove: "attempt", modelDirection: "continue", ...turn,
      });
      turns += 1;
      return result.sceneDescriptionSession!;
    };
    return { ...base, id, say };
  }

  it("follows one difficulty from a miss to independent use, and won't close while it's open", async () => {
    const { say } = await activeScene({ difficulty: "adaptive", length: "quick" });
    const label = "stare + gerundio";
    const missed = await say("La donna è indicando la mappa", "**La donna sta indicando la mappa.**", {
      observations: [{ label, result: "missed", example: "sta indicando" }],
    });
    expect(missed.teaching).toMatchObject({ justTaught: label, points: [{ label, status: "open", misses: 1 }] });

    const copied = await say("La donna sta indicando la mappa.", "Sì. And the man?", { observations: [{ label, result: "used_alone" }] });
    expect(copied.teaching?.points[0]?.status).toBe("helped");
    await say("perché?", "Because…", { learnerMove: "question", observations: [{ label, result: "asked" }] });
    await say("non so", "Try again", { learnerMove: "chat" });
    const held = await say("boh", "…", { learnerMove: "chat", modelDirection: "begin_closing" });
    expect(held.closingState).toBe("active");

    const alone = await say("L'uomo sta guardando la mappa", "Esatto", { observations: [{ label, result: "used_alone" }] });
    expect(alone.teaching?.points[0]?.status).toBe("independent");
    const closing = await say("Ci sono due sedie", "One more", { modelDirection: "begin_closing" });
    expect(closing.closingState).toBe("winding_down");
  });

  it("lets the learner leave early without credit, and carries open points into a retry", async () => {
    const { t, learner, learningProfileId, id, say } = await activeScene({ difficulty: "simple" });
    await expect(learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: id }))
      .rejects.toThrow("Reply to L2 once");
    await say("c'è due persone", "**Ci sono due persone.**", { observations: [{ label: "c'è / ci sono", result: "missed" }] });
    const finished = await learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: id });
    expect(finished).toMatchObject({ status: "completed", credited: false });
    await expect(learner.mutation(internal.domains.scene_description.interface.beginReview, { id }))
      .resolves.toMatchObject({ shouldGenerate: false });
    const evidence = await t.run((ctx) => ctx.db.query("activityEvidence")
      .withIndex("by_learningProfileId_and_occurredAt", (q) => q.eq("learningProfileId", learningProfileId)).collect());
    expect(evidence).toHaveLength(0);

    const retry = await learner.mutation(api.domains.scene_description.interface.retry, { sceneDescriptionSessionId: id });
    expect(retry.sceneDescriptionSession).toMatchObject({
      request: { difficulty: "simple" }, plan, teaching: { points: [{ label: "c'è / ci sono", status: "helped", misses: 0 }] },
    });
  });

  it("keeps private help out of the conversation", async () => {
    const { t, learner, other, id } = await activeScene({ difficulty: "adaptive" });
    const lesson = {
      structures: [{
        name: "Say what someone is doing", pattern: "stare + gerundio", explanation: "…", forms: [], examples: [],
        frame: { text: "La donna sta", prompt: "add an action", instruction: "Say what she is doing.", hints: ["indicando"] },
      }],
      words: [{ text: "la mappa", meaning: "map", kind: "thing" as const }],
    };
    await learner.mutation(internal.domains.scene_description.interface.saveLesson, { id, lesson });
    await learner.mutation(internal.domains.scene_description.interface.addWords, {
      id, words: [{ text: "La mappa", meaning: "map", kind: "thing" }, { text: "indicare", meaning: "to point at", kind: "action" }],
    });
    await learner.mutation(internal.domains.scene_description.interface.addStructureExample, {
      id, structureName: "Say what someone is doing", example: { text: "L'uomo sta pensando.", translation: "The man is thinking." },
    });
    await expect(other.mutation(internal.domains.scene_description.interface.addWords, { id, words: [] })).rejects.toThrow("not found");
    const session = await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
    expect(session.lesson?.words.map((word) => word.text)).toEqual(["indicare", "la mappa"]);
    expect(session.lesson?.structures[0]?.examples).toHaveLength(1);
    expect(session.turnCount).toBe(0);
    const messages = await t.run((ctx) => ctx.db.query("chatMessages").collect());
    expect(messages).toHaveLength(1);
  });

  it("resumes a single confirmed creation, rejects the timed-out worker and sends one non-replyable ready alert", async () => {
    vi.useFakeTimers();
    try {
      const { t, learner, other, learningProfileId } = await fixture();
      const session = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
      const generate = (topic: string) => learner.action(api.domains.scene_description.actions_interface.generate, {
        coachSessionId: session.id, clientRequestId: "approved", background: true, title: "Two friends",
        topic, difficulty: "adaptive", complexity: "focused",
      });
      const push = vi.spyOn(expo, "sendExpoPush").mockResolvedValue([{ status: "ok", id: "ticket" }]);
      await learner.mutation(api.domains.notifications.interface.registerDevice, { token: "ExpoPushToken[learner]", platform: "ios" });
      const approved = "Two people consult a map";
      const pending = await generate(approved);
      const id = pending!._id;
      expect(await generate(approved)).toMatchObject({ _id: id, status: "queued" });
      expect(await learner.query(api.domains.scene_description.practice_interface.returnToScene, { learningProfileId }))
        .toMatchObject({ coachSessionId: session.id, status: "queued" });
      await expect(other.mutation(api.domains.scene_description.interface.setReadyNotification, { id, enabled: true }))
        .rejects.toThrow("not found");
      await learner.mutation(api.domains.scene_description.interface.setReadyNotification, { id, enabled: true });
      const timedOut = () => t.mutation(internal.domains.scene_description.interface.fail, {
        id, generation: pending!.generation, error: "timeout",
      });
      await timedOut();
      const retry = await generate("Different topic after reconnection");
      expect(retry).toMatchObject({ _id: id, request: { topic: approved }, readyNotification: true });
      await timedOut();
      const planner = vi.spyOn(planning, "planSceneDescription").mockResolvedValue(plan);
      vi.spyOn(picture, "generateSceneImage").mockResolvedValue({ base64: "aW1hZ2U=", model: "test", mediaType: "image/png" });
      vi.spyOn(lesson, "generateSceneLesson").mockRejectedValue(new Error("Lesson unavailable"));
      vi.spyOn(photo, "locateSceneDetails").mockResolvedValue([]);
      vi.advanceTimersByTime(0);
      await t.finishInProgressScheduledFunctions();
      const ready = await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
      expect(ready).toMatchObject({ status: "ready", plan: { title: "Two friends" } });
      expect(planner).toHaveBeenCalledOnce();
      expect(planner.mock.calls[0][1].topic).toBe(approved);
      expect(await t.run(ctx => ctx.db.query("coachAccessClaims").collect())).toMatchObject([{ status: "consumed" }]);
      expect(await t.run(ctx => ctx.db.query("aiUsage").collect())).toMatchObject([{ count: 1 }]);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await t.mutation(internal.domains.scene_description.interface.notifyReady, { id });
      const alerts = await t.run(ctx => ctx.db.query("notifications").collect());
      expect(alerts).toMatchObject([{ kind: "scene_ready", coachSessionId: session.id, status: "sent" }]);
      expect(push).toHaveBeenCalledOnce();
      expect(push.mock.calls[0][0][0].data).toMatchObject({ kind: "scene_ready", coachSessionId: session.id });
      expect(alerts[0].replyKeyHash).toBeUndefined();
      await learner.mutation(api.domains.scene_description.interface.markOpened, { id });
      expect(await learner.query(api.domains.scene_description.practice_interface.returnToScene, { learningProfileId })).toBeNull();
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });

  it("keeps help choices private to the active scene without taking a turn", async () => {
    const { learner, other, id, say } = await activeScene({ difficulty: "adaptive" });
    const preferences = { hint: "start", feedback: "review", alwaysTranslate: true } as const;
    const update = api.domains.scene_description.practice_interface.updatePreferences;
    await expect(other.mutation(update, { id, preferences })).rejects.toThrow();
    await learner.mutation(update, { id, preferences });
    const scene = await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id });
    expect(scene).toMatchObject({ practicePreferences: preferences, turnCount: 0, authoredTurnCount: 0 });
    await say("Vedo due persone.", "Dove sono?");
    await learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: id });
    await expect(learner.mutation(update, { id, preferences })).rejects.toThrow("ended");
  });

  it("suppresses a requested alert when the picture was already opened", async () => {
    const { t, learner, id } = await activeScene({ difficulty: "adaptive" });
    await t.run(ctx => ctx.db.patch(id, { readyNotification: true }));
    await learner.mutation(api.domains.scene_description.interface.markOpened, { id });
    await t.mutation(internal.domains.scene_description.interface.notifyReady, { id });
    expect(await t.run(ctx => ctx.db.query("notifications").collect())).toHaveLength(0);
  });
});
