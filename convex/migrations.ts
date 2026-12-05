import { Migrations } from "@convex-dev/migrations";
import { components } from "./_generated/api";
import schema from "./schema";
import { normalizeCoachPolicy } from "./domains/coach_access/policy_definitions";

export const migrations = new Migrations(components.migrations, { schema });
export const run = migrations.runner();

export const coachPolicyDefinitionsToCurrentShape = migrations.define({
  table: "coachPolicyDefinitions",
  migrateOne: (_ctx, definition) => ({ settings: normalizeCoachPolicy(definition.settings) }),
});

export const coachEntitlementsToCurrentShape = migrations.define({
  table: "coachEntitlements",
  migrateOne: (_ctx, entitlement) => ({ effectivePolicy: normalizeCoachPolicy(entitlement.effectivePolicy) }),
});

export const deleteJourneyInvitations = migrations.define({
  table: "journeyInvitations",
  migrateOne: async (ctx, invitation) => {
    await ctx.db.delete(invitation._id);
  },
});
