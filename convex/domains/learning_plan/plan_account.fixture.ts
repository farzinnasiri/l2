/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { SAFE_COACH_POLICY } from "../coach_access/coach_policy";
import schema from "../../schema";

const modules = import.meta.glob("/convex/**/*.*s");

export async function learningPlanAccount() {
  const t = convexTest(schema, modules);
  const identity = {
    subject: "learning-plan-test",
    tokenIdentifier: "test|learning-plan",
  };
  const ids = await t.run(async (ctx) => {
    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role: "learner",
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: "it",
      setupStatus: "completed",
      proficiency: 2,
      desiredLanguageSelf: { contexts: ["independence"], qualities: ["curious"] },
      trainingRhythm: "flow",
      exposureChannels: ["l2_only"],
      createdAt: now,
      updatedAt: now,
    });
    const coachPolicyId = await ctx.db.insert("coachPolicyDefinitions", {
      policyKey: "base",
      version: 1,
      status: "active",
      settings: SAFE_COACH_POLICY,
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachPolicyHeads", {
      policyKey: "base",
      activeDefinitionId: coachPolicyId,
      version: 1,
      updatedAt: now,
    });
    const accessPlanId = await ctx.db.insert("accessPlanDefinitions", {
      planKey: "base",
      version: 1,
      status: "active",
      coachPolicyKey: "base",
      activatedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("accessPlanHeads", {
      planKey: "base",
      activeDefinitionId: accessPlanId,
      version: 1,
      updatedAt: now,
    });
    await ctx.db.insert("userPlanAssignments", {
      userId,
      planKey: "base",
      source: "default",
      assignedAt: now,
      updatedAt: now,
    });
    await ctx.db.insert("coachEntitlements", {
      userId,
      planKey: "base",
      planDefinitionId: accessPlanId,
      planVersion: 1,
      policyKey: "base",
      source: "default",
      sourceDefinitionId: coachPolicyId,
      sourceVersion: 1,
      effectivePolicy: SAFE_COACH_POLICY,
      accessMode: "unrestricted",
      cacheUpdatedAt: now,
      updatedAt: now,
    });
    return { userId, learningProfileId };
  });
  return { t, learner: t.withIdentity(identity), ...ids };
}
