import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation } from "../../_generated/server";
import { internal } from "../../_generated/api";
import { requireCompletedLearningProfile } from "../learning_profile/interface";

export const MAX_CONVERSATION_IMAGES = 4;
export const MAX_CONVERSATION_IMAGE_BYTES = 4_000_000;

const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function normalizedImageName(fileName: string, mediaType: string, createdAt: number) {
  const extension = mediaType === "image/png" ? "png" : mediaType === "image/jpeg" ? "jpg" : "webp";
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 48) || "image";
  const timestamp = new Date(createdAt).toISOString().replace(/[-:]/g, "").slice(0, 15);
  return `${base}-${timestamp}.${extension}`;
}

const generateUploadUrl = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.string(),
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await ctx.storage.generateUploadUrl();
  },
});

const register = mutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    storageId: v.id("_storage"),
    clientTurnId: v.string(),
    fileName: v.string(),
    width: v.number(),
    height: v.number(),
  },
  returns: v.id("conversationImages"),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const existing = await ctx.db.query("conversationImages")
      .withIndex("by_storageId", (q) => q.eq("storageId", args.storageId))
      .unique();
    if (existing) {
      if (existing.learningProfileId !== learningProfile._id || existing.clientTurnId !== args.clientTurnId) {
        throw new ConvexError("Image is unavailable");
      }
      return existing._id;
    }

    const metadata = await ctx.db.system.get("_storage", args.storageId);
    const mediaType = metadata?.contentType ?? "";
    if (!metadata || !SUPPORTED_IMAGE_TYPES.has(mediaType) || metadata.size > MAX_CONVERSATION_IMAGE_BYTES) {
      if (metadata) await ctx.storage.delete(args.storageId);
      throw new ConvexError("Use a JPEG, PNG, or WebP image smaller than 4 MB");
    }
    if (!Number.isInteger(args.width) || !Number.isInteger(args.height)
      || args.width < 1 || args.height < 1 || args.width > 8192 || args.height > 8192) {
      await ctx.storage.delete(args.storageId);
      throw new ConvexError("Image dimensions are invalid");
    }

    const createdAt = Date.now();
    const imageId = await ctx.db.insert("conversationImages", {
      learningProfileId: learningProfile._id,
      storageId: args.storageId,
      clientTurnId: args.clientTurnId,
      fileName: normalizedImageName(args.fileName, mediaType, createdAt),
      mediaType,
      sizeBytes: metadata.size,
      width: args.width,
      height: args.height,
      createdAt,
    });
    await ctx.scheduler.runAfter(24 * 60 * 60 * 1000, internal.domains.coaching.conversation_images_interface.cleanupPending, { imageId });
    return imageId;
  },
});

const cleanupPending = internalMutation({
  args: { imageId: v.id("conversationImages") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const image = await ctx.db.get(args.imageId);
    if (!image || image.messageId) return null;
    await ctx.storage.delete(image.storageId);
    await ctx.db.delete(image._id);
    return null;
  },
});

const discard = mutation({
  args: { imageId: v.id("conversationImages") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const image = await ctx.db.get(args.imageId);
    if (!image) return null;
    await requireCompletedLearningProfile(ctx, image.learningProfileId);
    if (image.messageId) throw new ConvexError("Sent images cannot be removed from the conversation");
    await ctx.storage.delete(image.storageId);
    await ctx.db.delete(image._id);
    return null;
  },
});

const resolvePendingForTurn = internalQuery({
  args: {
    learningProfileId: v.id("learningProfiles"),
    clientTurnId: v.string(),
    imageIds: v.array(v.id("conversationImages")),
  },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    if (args.imageIds.length > MAX_CONVERSATION_IMAGES || new Set(args.imageIds).size !== args.imageIds.length) {
      throw new ConvexError(`Add no more than ${MAX_CONVERSATION_IMAGES} images`);
    }
    return await Promise.all(args.imageIds.map(async (imageId) => {
      const image = await ctx.db.get(imageId);
      if (!image
        || image.learningProfileId !== args.learningProfileId
        || image.clientTurnId !== args.clientTurnId
        || image.messageId) {
        throw new ConvexError("Image is unavailable");
      }
      const url = await ctx.storage.getUrl(image.storageId);
      if (!url) throw new ConvexError("Image is unavailable");
      return { ...image, url };
    }));
  },
});

const resolveBoundForPrompt = internalQuery({
  args: {
    learningProfileId: v.id("learningProfiles"),
    imageIds: v.array(v.id("conversationImages")),
  },
  handler: async (ctx, args) => {
    await requireCompletedLearningProfile(ctx, args.learningProfileId);
    return await Promise.all(args.imageIds.map(async (imageId) => {
      const image = await ctx.db.get(imageId);
      if (!image || image.learningProfileId !== args.learningProfileId || !image.messageId) {
        throw new ConvexError("Image is unavailable");
      }
      const url = await ctx.storage.getUrl(image.storageId);
      if (!url) throw new ConvexError("Image is unavailable");
      return { ...image, url };
    }));
  },
});

export {
  cleanupPending,
  discard,
  generateUploadUrl,
  register,
  resolveBoundForPrompt,
  resolvePendingForTurn,
};
