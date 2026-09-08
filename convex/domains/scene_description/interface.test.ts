import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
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
});
