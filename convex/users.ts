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
import { interestById, MAX_DIGEST_INTERESTS } from "../src/constants/interests";
import { normalizeDigestInterestIds } from "../src/lib/digest-interests";
import { emitSuccess } from "./lib/observability";

function validatedDigestInterests(interests: string[]) {
  if (interests.some((interest) => !interestById(interest))) {
    throw new ConvexError("Choose interests from the available list");
  }
  const normalized = normalizeDigestInterestIds(interests);
  if (new Set(interests).size > MAX_DIGEST_INTERESTS) {
    throw new ConvexError(`Choose up to ${MAX_DIGEST_INTERESTS} interests`);
  }
  return normalized;
}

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

  const userId = await ctx.db.insert("users", {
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
  await emitSuccess(ctx, "user_created", String(userId));
  return userId;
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
    interests: v.optional(v.array(v.string())),
    persona: personaValidator,
    learningGoals: v.array(missionValidator),
    trainingRhythm: trainingRhythmValidator,
    exposureChannels: v.array(exposureChannelValidator),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const interests = args.interests === undefined
      ? undefined
      : validatedDigestInterests(args.interests);
    await ctx.db.patch("users", userId, {
      ...args,
      ...(interests === undefined ? {} : { interests }),
      missions: args.learningGoals,
      onboardingStatus: "completed",
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "onboarding_completed", String(userId), {
      "profile.target_language": args.targetLanguage,
      "profile.proficiency": args.proficiency,
      "profile.persona": args.persona,
      "profile.domain_count": args.domains.length,
      "profile.goal_count": args.learningGoals.length,
    });
    return await ctx.db.get(userId);
  },
});

export const updateProfile = mutation({
  args: {
    displayName: v.optional(v.string()),
    birthYear: v.optional(v.number()),
    targetLanguage: v.optional(languageValidator),
    proficiency: v.optional(proficiencyValidator),
    domains: v.optional(v.array(v.string())),
    persona: v.optional(personaValidator),
    learningGoals: v.optional(v.array(missionValidator)),
    trainingRhythm: v.optional(trainingRhythmValidator),
    exposureChannels: v.optional(v.array(exposureChannelValidator)),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    await ctx.db.patch("users", userId, {
      ...(args.displayName !== undefined ? { displayName: args.displayName } : {}),
      ...(args.birthYear !== undefined ? { birthYear: args.birthYear } : {}),
      ...(args.targetLanguage !== undefined ? { targetLanguage: args.targetLanguage } : {}),
      ...(args.proficiency !== undefined ? { proficiency: args.proficiency } : {}),
      ...(args.domains !== undefined ? { domains: args.domains } : {}),
      ...(args.persona !== undefined ? { persona: args.persona } : {}),
      ...(args.learningGoals !== undefined
        ? { learningGoals: args.learningGoals, missions: args.learningGoals }
        : {}),
      ...(args.trainingRhythm !== undefined ? { trainingRhythm: args.trainingRhythm } : {}),
      ...(args.exposureChannels !== undefined ? { exposureChannels: args.exposureChannels } : {}),
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "profile_updated", String(userId), {
      "profile.changed_fields": Object.keys(args),
    });
    return await ctx.db.get(userId);
  },
});

export const updateDigestInterests = mutation({
  args: {
    interests: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const interests = validatedDigestInterests(args.interests);
    await ctx.db.patch("users", userId, {
      interests,
      updatedAt: Date.now(),
    });
    await emitSuccess(ctx, "digest_interests_updated", String(userId), {
      "digest.interest_count": interests.length,
      "digest.interest_ids": interests,
    });
    return interests;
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
    await emitSuccess(
      ctx,
      args.status === "completed" ? "walkthrough_completed" : "walkthrough_skipped",
      String(userId),
    );
    return null;
  },
});
