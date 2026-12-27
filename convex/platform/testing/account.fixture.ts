/// <reference types="vite/client" />

import { convexTest, type TestConvex as ConvexTest } from "convex-test";
import { learningGoal } from "../../../shared/learning-profile/goal";
import type { Doc } from "../../_generated/dataModel";
import { SAFE_COACH_POLICY } from "../../domains/coach_access/coach_policy";
import type { CoachPolicySettings } from "../../domains/coach_access/model";
import schema from "../../schema";

export const convexTestModules = import.meta.glob("/convex/**/*.*s");

export type TestConvex = ConvexTest<typeof schema>;

export type TestAccountOptions = {
  subject?: string;
  email?: string;
  role?: "learner" | "admin";
  language?: "it" | "es" | "fr" | "de";
  proficiency?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  setupStatus?: "pending_setup" | "completed";
  accessMode?: "standard" | "unrestricted";
  policy?: CoachPolicySettings;
  seedEntitlement?: boolean;
  now?: number;
  profilePatch?: Partial<Omit<Doc<"learningProfiles">, "_id" | "_creationTime" | "userId">>;
};

export function testLevel(score: number, measuredAt = 0) {
  return { understanding: score, speaking: score, source: "check" as const, measuredAt, evidenceReadiness: 0 };
}

export function testGoal(startScore: number) {
  return learningGoal(
    { destination: "conversation", priorities: ["speaking"], passive: [], months: 12 },
    { startScore, language: "it", today: "2026-01-01" },
  );
}

export async function seedTestAccount(
  t: TestConvex,
  options: TestAccountOptions = {},
) {
  const role = options.role ?? "learner";
  const subject = options.subject ?? `test-${role}`;
  const identity = {
    subject,
    tokenIdentifier: `test|${subject}`,
    ...(options.email ? { email: options.email } : {}),
  };
  const policy = options.policy ?? SAFE_COACH_POLICY;
  const accessMode = options.accessMode ?? "unrestricted";
  const seedEntitlement = options.seedEntitlement ?? true;

  const ids = await t.run(async (ctx) => {
    const now = options.now ?? Date.now();
    const userId = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      clerkUserId: identity.subject,
      role,
      createdAt: now,
      updatedAt: now,
    });
    const learningProfileId = await ctx.db.insert("learningProfiles", {
      userId,
      language: options.language ?? "it",
      setupStatus: options.setupStatus ?? "completed",
      level: testLevel((options.proficiency ?? 2) * 100, now),
      goal: testGoal((options.proficiency ?? 2) * 100),
      createdAt: now,
      updatedAt: now,
      ...options.profilePatch,
    });
    await ctx.db.patch(userId, { activeLearningProfileId: learningProfileId });

    if (seedEntitlement) {
      const policyHead = await ctx.db
        .query("coachPolicyHeads")
        .withIndex("by_policyKey", (q) => q.eq("policyKey", "base"))
        .unique();
      let coachPolicyId = policyHead?.activeDefinitionId;
      if (!coachPolicyId) {
        coachPolicyId = await ctx.db.insert("coachPolicyDefinitions", {
          policyKey: "base",
          version: 1,
          status: "active",
          settings: policy,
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
      }

      const planHead = await ctx.db
        .query("accessPlanHeads")
        .withIndex("by_planKey", (q) => q.eq("planKey", "base"))
        .unique();
      let accessPlanId = planHead?.activeDefinitionId;
      if (!accessPlanId) {
        accessPlanId = await ctx.db.insert("accessPlanDefinitions", {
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
      }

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
        effectivePolicy: policy,
        accessMode,
        cacheUpdatedAt: now,
        updatedAt: now,
      });
    }

    return { userId, learningProfileId };
  });

  return {
    t,
    learner: t.withIdentity(identity),
    identity,
    ...ids,
  };
}

export async function createTestAccount(options: TestAccountOptions = {}) {
  const t = convexTest(schema, convexTestModules);
  return seedTestAccount(t, options);
}
