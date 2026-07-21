import { ConvexError, v } from "convex/values";
import { env, MutationCtx, QueryCtx, mutation, query } from "../../_generated/server";
import { Id } from "../../_generated/dataModel";
import { emitSuccess } from "../../platform/observability/wide_events";
import { ensureCoachEntitlement } from "../coach_access/policy";
import { ensureConfiguredAdmin } from "../access/admin_access_interface";

async function identityUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError("Not authenticated");
  }

  const existing = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();

  return { identity, existing };
}

export async function requireUserId(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const { existing } = await identityUser(ctx);
  if (!existing) {
    throw new ConvexError("User profile not found");
  }
  return existing._id;
}

export async function maybeUserId(ctx: QueryCtx | MutationCtx): Promise<Id<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const existing = await ctx.db
    .query("users")
    .withIndex("by_tokenIdentifier", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();

  return existing?._id ?? null;
}

type ClerkProfileSync = {
  email?: string;
  imageUrl?: string;
  displayName?: string;
  timezoneOffsetMinutes?: number;
};

function cleanProfileSync(profile?: ClerkProfileSync) {
  return {
    email: profile?.email || undefined,
    imageUrl: profile?.imageUrl || undefined,
    displayName: profile?.displayName || undefined,
    timezoneOffsetMinutes: profile?.timezoneOffsetMinutes,
  };
}

export async function getOrCreateUserId(
  ctx: MutationCtx,
  profile?: ClerkProfileSync,
): Promise<Id<"users">> {
  const { identity, existing } = await identityUser(ctx);
  const syncedProfile = cleanProfileSync(profile);
  const email = syncedProfile.email || identity.email;
  const imageUrl = syncedProfile.imageUrl || identity.pictureUrl;
  const displayName = syncedProfile.displayName || identity.name || email || "Learner";
  const isConfiguredAdmin = Boolean(email
    && env.BOOTSTRAP_ADMIN_EMAIL
    && email.toLowerCase() === env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

  if (existing) {
    const identityFields = {
      clerkUserId: identity.subject,
      email,
      imageUrl,
      displayName: existing.displayName || displayName,
      timezoneOffsetMinutes: syncedProfile.timezoneOffsetMinutes ?? existing.timezoneOffsetMinutes,
    };
    const identityChanged = existing.clerkUserId !== identityFields.clerkUserId
      || existing.email !== identityFields.email
      || existing.imageUrl !== identityFields.imageUrl
      || existing.displayName !== identityFields.displayName
      || existing.timezoneOffsetMinutes !== identityFields.timezoneOffsetMinutes;
    if (identityChanged) {
      await ctx.db.patch("users", existing._id, { ...identityFields, updatedAt: Date.now() });
    }
    await ensureCoachEntitlement(ctx, existing._id);
    if (isConfiguredAdmin) await ensureConfiguredAdmin(ctx, existing._id);
    return existing._id;
  }

  const userId = await ctx.db.insert("users", {
    tokenIdentifier: identity.tokenIdentifier,
    clerkUserId: identity.subject,
    email,
    imageUrl,
    displayName,
    timezoneOffsetMinutes: syncedProfile.timezoneOffsetMinutes,
    introWalkthroughStatus: null,
    role: "learner",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  await ensureCoachEntitlement(ctx, userId);
  if (isConfiguredAdmin) await ensureConfiguredAdmin(ctx, userId);
  await emitSuccess(ctx, "user_created", String(userId));
  return userId;
}

const getCurrentProfile = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    return await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();
  },
});

const ensureCurrentUser = mutation({
  args: {
    email: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    displayName: v.optional(v.string()),
    timezoneOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx, args);
    return await ctx.db.get(userId);
  },
});

const updateProfile = mutation({
  args: {
    displayName: v.optional(v.string()),
    birthYear: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, {
      ...(args.displayName !== undefined ? { displayName: args.displayName } : {}),
      ...(args.birthYear !== undefined ? { birthYear: args.birthYear } : {}),
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "profile_updated", String(userId), {
      "profile.changed_fields": Object.keys(args),
    });
    return await ctx.db.get(userId);
  },
});

const markWalkthrough = mutation({
  args: {
    status: v.union(v.literal("completed"), v.literal("skipped")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, {
      introWalkthroughStatus: args.status,
      updatedAt: Date.now(),
    });
    await emitSuccess(
      ctx,
      args.status === "completed" ? "walkthrough_completed" : "walkthrough_skipped",
      String(userId),
    );
    return null;
  },
});

export {
  getCurrentProfile,
  ensureCurrentUser,
  updateProfile,
  markWalkthrough,
};
