import { ConvexError, v } from "convex/values";
import { internal } from "../../_generated/api";
import type { Id } from "../../_generated/dataModel";
import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "../../_generated/server";
import { boundedText } from "../../platform/ai/access";
import { zoneEnabled } from "../../platform/features";
import { ZONE_FACES, ZONE_MESSAGE_MAX_LENGTH } from "../../../shared/zone/model";
import { requireCompletedLearningProfile } from "../learning_profile/interface";
import {
  acceptExchange, answerTurn, attachLateReply, currentSession, endSession, isIdle, openSession, prepareSession,
  reopenSession, resumeSession, settleWaiting, skipTurn, wakeSession, ZONE_SESSION,
} from "./sessions";
import { replyContext, writerContext } from "./prompt_context";
import { zoneExchangeValidator } from "./tables";
import { sessionView } from "./view";

async function ownedSession(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">, sessionId: Id<"zoneSessions">) {
  const { learningProfile } = await requireCompletedLearningProfile(ctx, learningProfileId);
  const session = await ctx.db.get(sessionId);
  if (!session || session.learningProfileId !== learningProfile._id) throw new ConvexError("Zone session not found");
  return { session, profile: learningProfile };
}

export const invitation = query({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    if (!zoneEnabled()) return null;
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const session = await currentSession(ctx, learningProfile._id);
    return { ready: Boolean(session), carryOn: session?.status === "active" && session.flow.answered > 0 };
  },
});

export const session = query({
  args: { learningProfileId: v.id("learningProfiles"), sessionId: v.optional(v.id("zoneSessions")) },
  handler: async (ctx, args) => {
    if (args.sessionId) {
      const owned = await ownedSession(ctx, args.learningProfileId, args.sessionId);
      return await sessionView(ctx, owned.session, owned.profile);
    }
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const current = await currentSession(ctx, learningProfile._id);
    return current ? await sessionView(ctx, current, learningProfile) : null;
  },
});

export const prepare = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (!zoneEnabled()) return null;
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    await prepareSession(ctx, learningProfile, Date.now());
    return null;
  },
});

export const open = mutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.id("zoneSessions"),
  handler: async (ctx, args) => {
    const { learningProfile } = await requireCompletedLearningProfile(ctx, args.learningProfileId);
    const now = Date.now();
    const resumed = await resumeSession(ctx, learningProfile, now);
    if (resumed) return resumed._id;
    const prepared = await prepareSession(ctx, learningProfile, now);
    return (await openSession(ctx, prepared, learningProfile, now))._id;
  },
});

const turnArgs = {
  learningProfileId: v.id("learningProfiles"),
  sessionId: v.id("zoneSessions"),
  turn: v.number(),
};

async function sessionAtTurn(ctx: MutationCtx, args: { learningProfileId: Id<"learningProfiles">; sessionId: Id<"zoneSessions">; turn: number }) {
  const { session, profile } = await ownedSession(ctx, args.learningProfileId, args.sessionId);
  const now = Date.now();
  const opened = await openSession(ctx, await wakeSession(ctx, session, profile, now), profile, now);
  return opened.status === "active" && opened.flow.turn === args.turn ? { session: opened, profile } : null;
}

export const answer = mutation({
  args: { ...turnArgs, reply: v.string(), said: v.string(), helped: v.boolean() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const said = boundedText(args.said, "Answer", ZONE_MESSAGE_MAX_LENGTH);
    const at = await sessionAtTurn(ctx, args);
    if (at) await answerTurn(ctx, at.session, at.profile, { reply: args.reply, said, helped: args.helped, now: Date.now() });
    return at !== null;
  },
});

export const skip = mutation({
  args: turnArgs,
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const at = await sessionAtTurn(ctx, args);
    if (at) await skipTurn(ctx, at.session, at.profile, Date.now());
    return at !== null;
  },
});

export const moveOn = mutation({
  args: turnArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    const at = await sessionAtTurn(ctx, args);
    if (at?.session.waiting) await settleWaiting(ctx, at.session, at.profile, null, Date.now());
    return null;
  },
});

export const oneMore = mutation({
  args: { learningProfileId: v.id("learningProfiles"), sessionId: v.id("zoneSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { session, profile } = await ownedSession(ctx, args.learningProfileId, args.sessionId);
    await reopenSession(ctx, session, profile, Date.now());
    return null;
  },
});

export const finish = mutation({
  args: { learningProfileId: v.id("learningProfiles"), sessionId: v.id("zoneSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { session, profile } = await ownedSession(ctx, args.learningProfileId, args.sessionId);
    const rested = session.messages.some((message) => message.key.includes(":closing-"));
    await endSession(ctx, session, profile, rested ? "rested" : "left", Date.now());
    return null;
  },
});

export const closeIfIdle = internalMutation({
  args: { sessionId: v.id("zoneSessions") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (session?.status !== "active") return null;
    const now = Date.now();
    const profile = await ctx.db.get(session.learningProfileId);
    if (profile && isIdle(session, now)) await endSession(ctx, session, profile, "idle", now);
    else if (profile) await ctx.scheduler.runAfter(ZONE_SESSION.idleMs, internal.domains.zone.interface.closeIfIdle, args);
    return null;
  },
});

export const prepareNext = internalMutation({
  args: { learningProfileId: v.id("learningProfiles") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const profile = await ctx.db.get(args.learningProfileId);
    if (profile?.setupStatus === "completed" && zoneEnabled()) await prepareSession(ctx, profile, Date.now());
    return null;
  },
});

export const writerSource = internalQuery({
  args: { sessionId: v.id("zoneSessions"), writingId: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.writing?.id !== args.writingId) return null;
    return await writerContext(ctx, session, args.writingId);
  },
});

export const exchangeWritten = internalMutation({
  args: {
    sessionId: v.id("zoneSessions"), writingId: v.string(),
    exchange: v.union(zoneExchangeValidator, v.null()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session || session.writing?.id !== args.writingId) return null;
    await acceptExchange(ctx, session, args.exchange, Date.now());
    return null;
  },
});

export const replySource = internalQuery({
  args: { sessionId: v.id("zoneSessions"), turn: v.number() },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    return session?.waiting?.turn === args.turn ? await replyContext(ctx, session, session.waiting) : null;
  },
});

const judgementValidator = v.object({
  outcome: v.union(v.literal("right"), v.literal("close"), v.literal("miss")),
  usedWord: v.boolean(),
  correction: v.optional(v.string()),
  note: v.optional(v.string()),
  reaction: v.optional(v.object({ text: v.string(), translation: v.string(), face: v.union(...ZONE_FACES.map((face) => v.literal(face))) })),
  learned: v.optional(v.array(v.string())),
});

export const replied = internalMutation({
  args: { sessionId: v.id("zoneSessions"), turn: v.number(), key: v.string(), judgement: v.union(judgementValidator, v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    const profile = session && await ctx.db.get(session.learningProfileId);
    if (!session || !profile) return null;
    if (session.waiting?.turn === args.turn && session.status === "active") {
      await settleWaiting(ctx, session, profile, args.judgement, Date.now());
    } else if (args.judgement) {
      await attachLateReply(ctx, session, args.key, args.judgement);
    }
    return null;
  },
});
