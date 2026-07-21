import { v } from "convex/values";
import { internalMutation, internalQuery, query } from "../../_generated/server";
import { COMMITMENT_NARRATION_VERSION } from "../../../src/domains/learning-profile/commitment-narration";

const beatIdValidator = v.union(
  v.literal("honesty"),
  v.literal("messy"),
  v.literal("support"),
  v.literal("real-talk"),
  v.literal("deal"),
  v.literal("signature"),
);

const assetValidator = v.object({
  beatId: beatIdValidator,
  url: v.string(),
});

const list = query({
  args: {},
  returns: v.array(assetValidator),
  handler: async (ctx) => {
    const assets = await ctx.db
      .query("commitmentNarrationAssets")
      .withIndex("by_version_and_beatId", (q) => q.eq("version", COMMITMENT_NARRATION_VERSION))
      .take(6);

    return await Promise.all(assets.map(async (asset) => {
      const url = await ctx.storage.getUrl(asset.storageId);
      if (!url) throw new Error(`Missing commitment narration file: ${asset.beatId}`);
      return { beatId: asset.beatId, url };
    }));
  },
});

const getGenerationState = internalQuery({
  args: { version: v.number() },
  returns: v.object({
    isAdmin: v.boolean(),
    assets: v.array(v.object({
      beatId: beatIdValidator,
      storageId: v.id("_storage"),
      contentHash: v.string(),
    })),
  }),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return { isAdmin: false, assets: [] };
    const user = await ctx.db
      .query("users")
      .withIndex("by_tokenIdentifier", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();
    if (user?.role !== "admin") return { isAdmin: false, assets: [] };

    const assets = await ctx.db
      .query("commitmentNarrationAssets")
      .withIndex("by_version_and_beatId", (q) => q.eq("version", args.version))
      .take(6);
    return {
      isAdmin: true,
      assets: assets.map((asset) => ({
        beatId: asset.beatId,
        storageId: asset.storageId,
        contentHash: asset.contentHash,
      })),
    };
  },
});

const saveGeneratedAsset = internalMutation({
  args: {
    beatId: beatIdValidator,
    version: v.number(),
    storageId: v.id("_storage"),
    contentHash: v.string(),
    voice: v.string(),
    model: v.string(),
  },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("commitmentNarrationAssets")
      .withIndex("by_version_and_beatId", (q) =>
        q.eq("version", args.version).eq("beatId", args.beatId),
      )
      .unique();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch("commitmentNarrationAssets", existing._id, {
        storageId: args.storageId,
        contentHash: args.contentHash,
        voice: args.voice,
        model: args.model,
        updatedAt: now,
      });
      return existing.storageId;
    }
    await ctx.db.insert("commitmentNarrationAssets", {
      ...args,
      createdAt: now,
      updatedAt: now,
    });
    return null;
  },
});

export {
  list,
  getGenerationState,
  saveGeneratedAsset,
};
