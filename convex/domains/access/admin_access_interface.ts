import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, type MutationCtx } from "../../_generated/server";
import type { Id } from "../../_generated/dataModel";
import { materializeCoachEntitlement } from "../coach_access/policy";
import { requireAdmin } from "./authorization";

async function setGrant(
  ctx: MutationCtx,
  input: {
    targetUserId: Id<"users">;
    actorUserId?: Id<"users">;
    scope: "coach" | "all";
    unrestricted: boolean;
    reason: string;
    expiresAt?: number;
  },
) {
  const existing = await ctx.db.query("accessGrants")
    .withIndex("by_userId_and_scope", (q) => q
      .eq("userId", input.targetUserId)
      .eq("scope", input.scope))
    .unique();
  const now = Date.now();
  if (input.unrestricted && input.expiresAt !== undefined && input.expiresAt <= now) {
    throw new ConvexError("Access grant expiry must be in the future");
  }
  if (input.unrestricted) {
    const grant = {
      mode: "unrestricted" as const,
      grantedBy: input.actorUserId,
      reason: input.reason,
      expiresAt: input.expiresAt,
      revokedAt: undefined,
      updatedAt: now,
    };
    if (existing) await ctx.db.patch(existing._id, grant);
    else await ctx.db.insert("accessGrants", {
      userId: input.targetUserId,
      scope: input.scope,
      ...grant,
      createdAt: now,
    });
  } else if (existing && existing.revokedAt === undefined) {
    await ctx.db.patch(existing._id, { revokedAt: now, updatedAt: now });
  }
  await materializeCoachEntitlement(ctx, input.targetUserId);
  await ctx.db.insert("accessAudits", {
    actorUserId: input.actorUserId,
    targetUserId: input.targetUserId,
    action: input.unrestricted ? "access_grant" : "access_revoke",
    scope: input.scope,
    expiresAt: input.unrestricted ? input.expiresAt : undefined,
    reason: input.reason,
    createdAt: now,
  });
}

export async function ensureConfiguredAdmin(ctx: MutationCtx, userId: Id<"users">) {
  const [user, grant] = await Promise.all([
    ctx.db.get(userId),
    ctx.db.query("accessGrants")
      .withIndex("by_userId_and_scope", (q) => q.eq("userId", userId).eq("scope", "all"))
      .unique(),
  ]);
  if (!user) throw new ConvexError("User not found");
  const hasUnrestrictedGrant = grant?.mode === "unrestricted"
    && grant.revokedAt === undefined
    && grant.expiresAt === undefined;
  if (user.role === "admin" && hasUnrestrictedGrant) return;

  const now = Date.now();
  if (user.role !== "admin") {
    await ctx.db.patch(user._id, { role: "admin", updatedAt: now });
    await ctx.db.insert("accessAudits", {
      targetUserId: user._id,
      action: "bootstrap",
      reason: "Configured bootstrap administrator",
      createdAt: now,
    });
  }
  if (!hasUnrestrictedGrant) {
    await setGrant(ctx, {
      targetUserId: user._id,
      scope: "all",
      unrestricted: true,
      reason: "Configured bootstrap administrator",
    });
  }
}

const bootstrap = internalMutation({
  args: { clerkUserId: v.string(), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const user = await ctx.db.query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", args.clerkUserId))
      .unique();
    if (!user) throw new ConvexError("User not found");
    const now = Date.now();
    await ctx.db.patch(user._id, { role: "admin", updatedAt: now });
    await ctx.db.insert("accessAudits", {
      targetUserId: user._id,
      action: "bootstrap",
      reason: args.reason,
      createdAt: now,
    });
    await setGrant(ctx, {
      targetUserId: user._id,
      scope: "all",
      unrestricted: true,
      reason: args.reason,
    });
    return null;
  },
});

const setRole = mutation({
  args: {
    targetUserId: v.id("users"),
    role: v.union(v.literal("learner"), v.literal("admin")),
    reason: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new ConvexError("User not found");
    if (admin._id === target._id && args.role !== "admin") {
      throw new ConvexError("An admin cannot revoke their own role");
    }
    await ctx.db.patch(target._id, { role: args.role, updatedAt: Date.now() });
    await ctx.db.insert("accessAudits", {
      actorUserId: admin._id,
      targetUserId: target._id,
      action: args.role === "admin" ? "role_grant" : "role_revoke",
      reason: args.reason,
      createdAt: Date.now(),
    });
    return null;
  },
});

const setUnrestrictedAccess = mutation({
  args: {
    targetUserId: v.id("users"),
    scope: v.union(v.literal("coach"), v.literal("all")),
    unrestricted: v.boolean(),
    reason: v.string(),
    expiresAt: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const admin = await requireAdmin(ctx);
    const target = await ctx.db.get(args.targetUserId);
    if (!target) throw new ConvexError("User not found");
    await setGrant(ctx, { ...args, actorUserId: admin._id });
    return null;
  },
});

export {
  bootstrap,
  setRole,
  setUnrestrictedAccess,
};
