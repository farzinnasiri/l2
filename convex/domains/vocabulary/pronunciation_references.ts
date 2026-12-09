import { v } from "convex/values";
import { internalMutation, internalQuery } from "../../_generated/server";

export const get = internalQuery({
  args: { key: v.string() },
  returns: v.union(v.id("_storage"), v.null()),
  handler: async (ctx, { key }) => {
    const row = await ctx.db.query("pronunciationReferences").withIndex("by_key", (q) => q.eq("key", key)).unique();
    return row?.storageId ?? null;
  },
});

/** Keeps the first reading stored under a key; a racing duplicate is deleted so storage holds one copy. */
export const save = internalMutation({
  args: { key: v.string(), storageId: v.id("_storage") },
  returns: v.null(),
  handler: async (ctx, { key, storageId }) => {
    const existing = await ctx.db.query("pronunciationReferences").withIndex("by_key", (q) => q.eq("key", key)).unique();
    if (existing) await ctx.storage.delete(storageId);
    else await ctx.db.insert("pronunciationReferences", { key, storageId });
    return null;
  },
});
