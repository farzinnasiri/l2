import { convexTest } from "convex-test";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import schema from "../../schema";
import { SAFE_COACH_POLICY } from "../../../src/domains/coach-access/policy";

const modules = import.meta.glob("/convex/**/*.*s");

export async function createCoachAccessFixture(role: "learner" | "admin" = "learner") {
  const t = convexTest(schema, modules);
  const identity = { subject: `coach-${role}`, tokenIdentifier: `test|coach-${role}` };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role,
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", { userId, language: "it", setupStatus: "completed", proficiency: 2, desiredLanguageSelf: { contexts: ["independence"], qualities: ["direct"] }, createdAt: now, updatedAt: now });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });
    const definitionId = await ctx.db.insert("coachPolicyDefinitions", { policyKey: "base", version: 1, status: "active", settings: SAFE_COACH_POLICY, activatedAt: now, createdAt: now, updatedAt: now });
    await ctx.db.insert("coachPolicyHeads", { policyKey: "base", activeDefinitionId: definitionId, version: 1, updatedAt: now });
    const planDefinitionId = await ctx.db.insert("accessPlanDefinitions", { planKey: "base", version: 1, status: "active", coachPolicyKey: "base", activatedAt: now, createdAt: now, updatedAt: now });
    await ctx.db.insert("accessPlanHeads", { planKey: "base", activeDefinitionId: planDefinitionId, version: 1, updatedAt: now });
    await ctx.db.insert("userPlanAssignments", { userId, planKey: "base", source: "default", assignedAt: now, updatedAt: now });
    await ctx.db.insert("coachEntitlements", { userId, planKey: "base", planDefinitionId, planVersion: 1, policyKey: "base", source: "default", sourceDefinitionId: definitionId, sourceVersion: 1, effectivePolicy: SAFE_COACH_POLICY, accessMode: role === "admin" ? "unrestricted" : "standard", cacheUpdatedAt: now, updatedAt: now });
    await ctx.db.insert("coachSchedules", { learningProfileId, timeZone: "UTC", weeklySlots: [{ weekday: 1, startMinute: 1080 }, { weekday: 3, startMinute: 1080 }], status: "active", policyVersion: 1, revision: 1, notificationsEnabled: false, reminderOffsetMinutes: 30, recentPatternEdits: [], recentReschedules: [], createdAt: now, updatedAt: now });
    const firstSessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    const secondSessionId = await ctx.db.insert("chatSessions", { learningProfileId, turnCount: 0, createdAt: now, updatedAt: now });
    return { learningProfileId, firstSessionId, secondSessionId };
  });
  const authenticated = t.withIdentity(identity);

  return {
    t: authenticated,
    ...ids,
    reserveGeneralTurn(accessKey: string, generalConversationId = ids.firstSessionId) {
      return authenticated.mutation(internal.domains.coach_access.interface.reserve, {
        learningProfileId: ids.learningProfileId,
        capability: "general_conversation",
        accessKey,
        generalConversationId,
      });
    },
    async expireClaim(claimId: Id<"coachAccessClaims">) {
      await authenticated.run(async (ctx) => {
        await ctx.db.patch(claimId, { expiresAt: Date.now() - 1 });
      });
    },
  };
}
