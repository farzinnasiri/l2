import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { chatRoleValidator } from "./validators";
import { getOrCreateUserId, maybeUserId, requireUserId } from "./users";

export const getMostRecentSession = query({
  args: {},
  handler: async (ctx) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return null;
    return await ctx.db
      .query("chatSessions")
      .withIndex("by_userId_and_updatedAt", (q) => q.eq("userId", userId))
      .order("desc")
      .first();
  },
});

export const createSession = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getOrCreateUserId(ctx);
    const now = Date.now();
    const id = await ctx.db.insert("chatSessions", {
      userId,
      turnCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    return await ctx.db.get(id);
  },
});

export const listMessages = query({
  args: {
    sessionId: v.id("chatSessions"),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await maybeUserId(ctx);
    if (!userId) return [];
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
    const messages = await ctx.db
      .query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", args.sessionId))
      .collect();
    const sorted = messages.sort((a, b) => a.createdAt - b.createdAt);
    return args.limit ? sorted.slice(-args.limit) : sorted;
  },
});

export const addMessage = mutation({
  args: {
    sessionId: v.id("chatSessions"),
    role: chatRoleValidator,
    content: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
    const now = Date.now();
    const id = await ctx.db.insert("chatMessages", {
      userId,
      sessionId: args.sessionId,
      role: args.role,
      content: args.content,
      createdAt: now,
    });
    await ctx.db.patch(args.sessionId, { updatedAt: now });
    return await ctx.db.get(id);
  },
});

export const incrementTurnCount = mutation({
  args: { sessionId: v.id("chatSessions") },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx);
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.userId !== userId) throw new ConvexError("Session not found");
    const turnCount = session.turnCount + 1;
    await ctx.db.patch(args.sessionId, { turnCount, updatedAt: Date.now() });
    return turnCount;
  },
});
