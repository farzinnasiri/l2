import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { languageValidator } from "./validators";
import { getOrCreateUserId, maybeUserId } from "./users";
import { emitSuccess } from "./lib/observability";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("settings")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
  },
});

export const save = mutation({
  args: {
    theme: v.optional(v.string()),
    themeColor: v.optional(v.string()),
    language: v.optional(languageValidator),
    voice: v.optional(v.string()),
    speed: v.optional(v.string()),
    soundEffectsEnabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getOrCreateUserId(ctx);
    const existing = await ctx.db
      .query("settings")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    const payload = { ...args, updatedAt: Date.now() };
    if (existing) {
      await ctx.db.patch(existing._id, payload);
      await emitSuccess(ctx, "settings_updated", String(userId), {
        "settings.changed_fields": Object.keys(args),
        "settings.created": false,
      });
      return existing._id;
    }
    const id = await ctx.db.insert("settings", { userId, ...payload });
    await emitSuccess(ctx, "settings_updated", String(userId), {
      "settings.changed_fields": Object.keys(args),
      "settings.created": true,
    });
    return id;
  },
});
