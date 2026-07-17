import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { SAFE_COACH_POLICY } from "../src/constants/coach-availability";

const modules = import.meta.glob("./**/*.*s");

describe("coach policy seeding", () => {
  it("preserves the database-activated policy while synchronizing a user", async () => {
    const t = convexTest(schema, modules);
    const identity = { subject: "future-policy", tokenIdentifier: "test|future-policy" };
    const definitionId = await t.run(async (ctx) => {
      const now = Date.now();
      const id = await ctx.db.insert("coachPolicyDefinitions", {
        policyKey: "base",
        version: 4,
        status: "active",
        settings: { ...SAFE_COACH_POLICY, limitedGeneralTurnsPerLocalDay: 2 },
        activatedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      await ctx.db.insert("coachPolicyHeads", {
        policyKey: "base",
        activeDefinitionId: id,
        version: 4,
        updatedAt: now,
      });
      return id;
    });

    const authenticated = t.withIdentity(identity);
    await authenticated.mutation(api.users.ensureCurrentUser, {});
    await authenticated.mutation(api.users.ensureCurrentUser, { displayName: "Synced again" });

    const state = await t.run(async (ctx) => ({
      head: await ctx.db.query("coachPolicyHeads").withIndex("by_policyKey", (q) => q.eq("policyKey", "base")).unique(),
      definitions: await ctx.db.query("coachPolicyDefinitions").collect(),
      entitlement: await ctx.db.query("coachEntitlements").unique(),
    }));
    expect(state.head).toMatchObject({ activeDefinitionId: definitionId, version: 4 });
    expect(state.definitions).toHaveLength(1);
    expect(state.entitlement).toMatchObject({
      sourceDefinitionId: definitionId,
      sourceVersion: 4,
      effectivePolicy: { limitedGeneralTurnsPerLocalDay: 2 },
    });
  });
});
