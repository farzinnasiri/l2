import { ConvexError, v } from "convex/values";
import { MutationCtx, QueryCtx, mutation, query } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import {
  languageValidator,
  missionValidator,
  personaValidator,
  proficiencyValidator,
  trainingRhythmValidator,
  exposureChannelValidator,
} from "./validators";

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

  if (existing) {
    const updatedIdentityFields = {
      clerkUserId: identity.subject,
      email,
      imageUrl,
      displayName: existing.displayName || displayName,
      timezoneOffsetMinutes: syncedProfile.timezoneOffsetMinutes ?? existing.timezoneOffsetMinutes,
      updatedAt: Date.now(),
    };
    await ctx.db.patch("users", existing._id, updatedIdentityFields);
    return existing._id;
  }

  return await ctx.db.insert("users", {
    tokenIdentifier: identity.tokenIdentifier,
    clerkUserId: identity.subject,
    email,
    imageUrl,
    displayName,
    timezoneOffsetMinutes: syncedProfile.timezoneOffsetMinutes,
    onboardingStatus: "pending",
    introWalkthroughStatus: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
}

export const getCurrentProfile = query({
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

export const ensureCurrentUser = mutation({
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

export const saveOnboarding = mutation({
  args: {
    displayName: v.string(),
    birthYear: v.number(),
    targetLanguage: languageValidator,
    proficiency: proficiencyValidator,
    domains: v.array(v.string()),
    persona: personaValidator,
    learningGoals: v.array(missionValidator),
    trainingRhythm: trainingRhythmValidator,
    exposureChannels: v.array(exposureChannelValidator),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    await ctx.db.patch("users", userId, {
      ...args,
      missions: args.learningGoals,
      onboardingStatus: "completed",
      updatedAt: Date.now(),
    });
    return await ctx.db.get(userId);
  },
});

export const markWalkthrough = mutation({
  args: {
    status: v.union(v.literal("completed"), v.literal("skipped")),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, {
      introWalkthroughStatus: args.status,
      updatedAt: Date.now(),
    });
    return null;
  },
});
