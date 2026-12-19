import { describe, expect, it, vi } from "vitest";
import * as picture from "../../platform/ai/image_generation";
import * as expo from "../../platform/push/expo";
import * as planning from "./prompts/scene.prompt";
import * as lesson from "./prompts/lesson.prompt";
import * as photo from "./prompts/photo.prompt";
import { api, internal } from "../../_generated/api";
import { createTestAccount, seedTestAccount } from "../../platform/testing/account.fixture";
import { collectLearningPlanState } from "../learning_plan/evidence";
import { localDateAt } from "../../platform/time/local_calendar";

const plan = {
  title: "Two people and a map", sceneSummary: "A woman points at a map.", imagePrompt: "map", altText: "Two people",
  visibleElements: ["a map"], languageOpportunities: ["actions"], openingQuestion: "Cosa sta facendo la donna?",
};

async function fixture() {
  const primary = await createTestAccount({
    subject: "scene-description", proficiency: 2, seedEntitlement: false,
    profilePatch: { persona: 1, desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] } },
  });
  const other = await seedTestAccount(primary.t, { subject: "other-scene-description", seedEntitlement: false });
  return { ...primary, other: other.learner };
}

async function activeScene(request: { difficulty: "simple" | "adaptive"; length?: "quick" }) {
  const base = await fixture();
  const coachSession = await base.learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId: base.learningProfileId });
  const created = await base.learner.mutation(internal.domains.scene_description.interface.createPending, {
    coachSessionId: coachSession.id, clientRequestId: "teaching-scene",
    request: { ...request, complexity: "focused", language: "Italian" }, style: "gouache",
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

describe("Scene Description session interface", () => {
  it("creates idempotently, stays owned, resolves only while active, and fences stale photo details", async () => {
    const { t, learner, other, learningProfileId } = await fixture();
    const coach = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const req = {
      coachSessionId: coach.id, clientRequestId: "scene-request-1",
      request: { topic: "a market", difficulty: "adaptive" as const, complexity: "layered" as const, language: "Italian" },
      style: "documentary" as const,
    };
    const first = await learner.mutation(internal.domains.scene_description.interface.createPending, req);
    const dup = await learner.mutation(internal.domains.scene_description.interface.createPending, req);
    expect([first.created, dup.created, dup.session?._id]).toEqual([true, false, first.session?._id]);

    const id = first.session!._id;
    await expect(learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id }))
      .resolves.toMatchObject({ status: "queued", imageUrl: null });
    await expect(other.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id }))
      .rejects.toThrow("Scene Description Session not found");
    await expect(learner.query(api.domains.scene_description.interface.getForConversation, { generalConversationId: coach.generalConversationId! }))
      .resolves.toMatchObject({ _id: id });

    const [imageStorageId, stale] = await t.run(async (ctx) => {
      const current = await ctx.storage.store(new Blob(["new"]));
      await ctx.db.patch(id, { status: "ready", imageStorageId: current });
      return [current, await ctx.storage.store(new Blob(["old"]))];
    });
    const details = [{ x: 0.6, y: 0.45, text: "il libro", meaning: "the book", phrase: "il libro aperto", translation: "the open book" }];
    const photoApi = internal.domains.scene_description.photo_interface;
    await t.mutation(photoApi.saveDetails, { id, imageStorageId: stale, details: [] });
    await t.mutation(photoApi.saveDetails, { id, imageStorageId, details });
    await t.mutation(photoApi.saveDetails, { id, imageStorageId, details: [] });
    expect(await t.query(photoApi.photoContext, { id, imageStorageId })).toBeNull();
    expect((await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id })).photoDetails).toEqual(details);

    await t.run((ctx) => ctx.db.patch(coach.id, { mode: "general" }));
    await expect(learner.query(api.domains.scene_description.interface.getForConversation, { generalConversationId: coach.generalConversationId! }))
      .resolves.toBeNull();
  });

  it("completes a planned scene activity and credits production only when the bounded session finishes", async () => {
    const { t, learner, userId, learningProfileId } = await fixture();
    const coach = await learner.mutation(api.domains.coaching.interface.createGeneral, { learningProfileId });
    const learningActivityId = await t.run(async (ctx) => {
      const now = Date.now();
      const planId = await ctx.db.insert("masteryPlans", {
        learningProfileId, language: "it", localDate: "2026-08-09", timeZone: "Europe/Rome", status: "active",
        policyVersion: "test-scene-description", cycle: 0, swapUsed: false, supplementalAdded: false, createdAt: now, updatedAt: now,
      });
      return await ctx.db.insert("masteryMissions", {
        planId, learningProfileId, language: "it", ordinal: 0, cycle: 0, activityId: "describe_scene_work_office",
        family: "production", title: "Describe an office scene", detail: "Describe visible details.", reasonCode: "production_gap",
        status: "in_progress", availability: "coach_window", selectionScore: 1, startedAt: now, createdAt: now, updatedAt: now,
        launch: { kind: "scene_description", topic: "work and office life", difficulty: "adaptive", complexity: "layered" },
      });
    });
    const created = await learner.mutation(internal.domains.scene_description.interface.createPending, {
      coachSessionId: coach.id, clientRequestId: "planned-scene-request", learningActivityId,
      request: { topic: "an office kitchen", difficulty: "adaptive", complexity: "layered", language: "Italian" }, style: "cut_paper",
    });
    const id = created.session!._id;
    await t.run((ctx) => ctx.db.patch(id, { status: "ready", turnCount: 0, authoredTurnCount: 0, closingState: "active" }));

    for (let i = 0; i < 10; i += 1) {
      await learner.mutation(internal.domains.scene_description.interface.appendTurn, {
        id, clientTurnId: `description-${i}`, expectedTurnCount: i,
        learnerContent: "Vedo una donna in cucina.", coachContent: "Bene. Che cosa sta facendo?",
        modelDirection: "continue", learnerMove: "attempt",
      });
    }
    await expect(t.run((ctx) => ctx.db.get(learningActivityId))).resolves.toMatchObject({ status: "in_progress" });

    await learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: id });
    await expect(t.run((ctx) => ctx.db.get(learningActivityId))).resolves.toMatchObject({ status: "completed", sourceId: String(id) });
    await expect(learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id }))
      .resolves.toMatchObject({ status: "completed", completionReason: "learner", turnCount: 10 });

    const now = Date.now();
    const state = await t.run((ctx) => collectLearningPlanState(ctx, {
      userId, learningProfileId, localDate: localDateAt(now, "Europe/Rome"), timeZone: "Europe/Rome", now,
    }));
    expect(state.daysSinceProduction).toBe(0);
    expect(state.heatmap.at(-1)).toBeGreaterThan(0);
  });

  it("tracks teaching progression, gates closing and early credit, and carries open points into a retry", async () => {
    const adaptive = await activeScene({ difficulty: "adaptive", length: "quick" });
    const label = "stare + gerundio";
    const missed = await adaptive.say("La donna è indicando la mappa", "**La donna sta indicando la mappa.**", {
      observations: [{ label, result: "missed", example: "sta indicando" }],
    });
    expect(missed.teaching).toMatchObject({ justTaught: label, points: [{ label, status: "open", misses: 1 }] });
    expect((await adaptive.say("La donna sta indicando la mappa.", "Sì.", { observations: [{ label, result: "used_alone" }] })).teaching?.points[0]?.status).toBe("helped");
    await adaptive.say("perché?", "Because…", { learnerMove: "question", observations: [{ label, result: "asked" }] });
    await adaptive.say("non so", "Try again", { learnerMove: "chat" });
    expect((await adaptive.say("boh", "…", { learnerMove: "chat", modelDirection: "begin_closing" })).closingState).toBe("active");
    expect((await adaptive.say("L'uomo sta guardando la mappa", "Esatto", { observations: [{ label, result: "used_alone" }] })).teaching?.points[0]?.status).toBe("independent");
    expect((await adaptive.say("Ci sono due sedie", "One more", { modelDirection: "begin_closing" })).closingState).toBe("winding_down");

    const simple = await activeScene({ difficulty: "simple" });
    await expect(simple.learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: simple.id }))
      .rejects.toThrow("Reply to L2 once");
    await simple.say("c'è due persone", "**Ci sono due persone.**", { observations: [{ label: "c'è / ci sono", result: "missed" }] });
    expect(await simple.learner.mutation(api.domains.scene_description.interface.finish, { sceneDescriptionSessionId: simple.id }))
      .toMatchObject({ status: "completed", credited: false });
    await expect(simple.learner.mutation(internal.domains.scene_description.interface.beginReview, { id: simple.id }))
      .resolves.toMatchObject({ shouldGenerate: false });
    expect(await simple.t.run((ctx) => ctx.db.query("activityEvidence")
      .withIndex("by_learningProfileId_and_occurredAt", (q) => q.eq("learningProfileId", simple.learningProfileId)).collect())).toHaveLength(0);
    const retry = await simple.learner.mutation(api.domains.scene_description.interface.retry, { sceneDescriptionSessionId: simple.id });
    expect(retry.sceneDescriptionSession).toMatchObject({
      request: { difficulty: "simple" }, plan, teaching: { points: [{ label: "c'è / ci sono", status: "helped", misses: 0 }] },
    });
  });

  it("resumes one confirmed creation, fences timed-out workers, and sends one non-replyable ready alert", async () => {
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
      await expect(other.mutation(api.domains.scene_description.interface.setReadyNotification, { id, enabled: true })).rejects.toThrow("not found");
      await learner.mutation(api.domains.scene_description.interface.setReadyNotification, { id, enabled: true });

      const timedOut = () => t.mutation(internal.domains.scene_description.interface.fail, { id, generation: pending!.generation, error: "timeout" });
      await timedOut();
      expect(await generate("Different topic after reconnection")).toMatchObject({ _id: id, request: { topic: approved }, readyNotification: true });
      await timedOut();

      const planner = vi.spyOn(planning, "planSceneDescription").mockResolvedValue(plan);
      vi.spyOn(picture, "generateSceneImage").mockResolvedValue({ base64: "aW1hZ2U=", model: "test", mediaType: "image/png" });
      vi.spyOn(lesson, "generateSceneLesson").mockRejectedValue(new Error("Lesson unavailable"));
      vi.spyOn(photo, "locateSceneDetails").mockResolvedValue([]);
      vi.advanceTimersByTime(0);
      await t.finishInProgressScheduledFunctions();

      expect(await learner.query(api.domains.scene_description.interface.get, { sceneDescriptionSessionId: id }))
        .toMatchObject({ status: "ready", plan: { title: "Two friends" } });
      expect(planner).toHaveBeenCalledOnce();
      expect(planner.mock.calls[0][1].topic).toBe(approved);
      expect(await t.run((ctx) => ctx.db.query("coachAccessClaims").collect())).toMatchObject([{ status: "consumed" }]);
      expect(await t.run((ctx) => ctx.db.query("aiUsage").collect())).toMatchObject([{ count: 1 }]);
      await t.finishAllScheduledFunctions(vi.runAllTimers);
      await t.mutation(internal.domains.scene_description.interface.notifyReady, { id });
      const alerts = await t.run((ctx) => ctx.db.query("notifications").collect());
      expect(alerts).toMatchObject([{ kind: "scene_ready", coachSessionId: session.id, status: "sent" }]);
      expect(push).toHaveBeenCalledOnce();
      expect(alerts[0].replyKeyHash).toBeUndefined();
      await learner.mutation(api.domains.scene_description.interface.markOpened, { id });
      expect(await learner.query(api.domains.scene_description.practice_interface.returnToScene, { learningProfileId })).toBeNull();
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });
});
