import { ConvexError, v } from "convex/values";
import { internalMutation } from "../../_generated/server";
import { requireUserId } from "../identity/interface";

const consume = internalMutation({
  args: { date: v.string(), kind: v.string(), limit: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db
      .query("aiUsage")
      .withIndex("by_userId_and_date_and_kind", (q) =>
        q.eq("userId", userId).eq("date", args.date).eq("kind", args.kind),
      )
      .unique();
    if (existing && existing.count >= args.limit) throw new ConvexError("AI_DAILY_LIMIT_REACHED");
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, { count: existing.count + 1, updatedAt: now });
    } else {
      await ctx.db.insert("aiUsage", { userId, date: args.date, kind: args.kind, count: 1, updatedAt: now });
    }
  },
});

const record = internalMutation({
  args: { date: v.string(), kind: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const existing = await ctx.db
      .query("aiUsage")
      .withIndex("by_userId_and_date_and_kind", (q) =>
        q.eq("userId", userId).eq("date", args.date).eq("kind", args.kind),
      )
      .unique();
    const now = Date.now();
    if (existing) await ctx.db.patch(existing._id, { count: existing.count + 1, updatedAt: now });
    else await ctx.db.insert("aiUsage", { userId, date: args.date, kind: args.kind, count: 1, updatedAt: now });
    return null;
  },
});

export {
  consume,
  record,
};
