import { v } from "convex/values";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../../../_generated/server";
import type { Id } from "../../../_generated/dataModel";
import {
  emptyLearnerPortraitNotes,
  LEARNER_PORTRAIT_LIMITS,
  normalizeLearnerPortrait,
  shouldRefreshLearnerPortrait,
  withLearnerAuthority,
} from "../learner_portrait";
import { portraitDoc, portraitFromDoc } from "./knowledge";
import { learnerPortraitConversationValidator, learnerPortraitNotesValidator } from "./validators";
import { assignedAccessPlanKey } from "../../access/plans";

const SESSIONS_PER_REFRESH = 8;
const SESSIONS_SCANNED_PER_REFRESH = 50;

export type PortraitSourceMessage = {
  conversationId: Id<"chatSessions">;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
};

async function unprocessedMessages(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  processedThrough: number,
) {
  const unread = await ctx.db.query("chatSessions")
    .withIndex("by_learningProfileId_and_updatedAt", (q) => q
      .eq("learningProfileId", learningProfileId)
      .gt("updatedAt", processedThrough))
    .take(SESSIONS_SCANNED_PER_REFRESH);
  const firstUnread = await Promise.all(unread.map(async (session) => ({
    session,
    startsAt: (await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q.eq("sessionId", session._id).gt("createdAt", processedThrough))
      .first())?.createdAt,
  })));
  const waiting = firstUnread
    .filter((item): item is { session: typeof item.session; startsAt: number } => item.startsAt !== undefined)
    .sort((left, right) => left.startsAt - right.startsAt);
  const sessions = waiting.slice(0, SESSIONS_PER_REFRESH).map(({ session }) => session);
  const nextStartsAt = waiting[SESSIONS_PER_REFRESH]?.startsAt;
  const messages: PortraitSourceMessage[] = [];
  for (const session of sessions) {
    const rows = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q
        .eq("sessionId", session._id)
        .gt("createdAt", processedThrough))
      .take(LEARNER_PORTRAIT_LIMITS.messagesPerRefresh);
    if (!rows.some((row) => row.role === "user" && row.recallEligible)) continue;
    for (const row of rows) {
      if (!row.content.trim() || row.ui || (nextStartsAt !== undefined && row.createdAt >= nextStartsAt)) continue;
      messages.push({ conversationId: session._id, role: row.role, content: row.content, createdAt: row.createdAt });
    }
  }
  messages.sort((left, right) => left.createdAt - right.createdAt);
  let selected = messages.slice(0, LEARNER_PORTRAIT_LIMITS.messagesPerRefresh);
  const cutoff = messages[selected.length];
  if (cutoff) selected = selected.filter((message) => message.createdAt < cutoff.createdAt);
  return selected;
}

const getForPrompt = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const doc = await portraitDoc(ctx, args.learningProfileId);
    return doc ? { ...portraitFromDoc(doc), updatedAt: doc.updatedAt } : null;
  },
});

const getWriterContext = internalQuery({
  args: { learningProfileId: v.id("learningProfiles") },
  handler: async (ctx, args) => {
    const profile = await ctx.db.get(args.learningProfileId);
    if (!profile) return null;
    const user = await ctx.db.get(profile.userId);
    return {
      language: profile.language,
      learnerName: user?.displayName?.trim() || "the learner",
      accessPlanKey: await assignedAccessPlanKey(ctx, profile.userId),
    };
  },
});

const claimRefresh = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    currentConversationId: v.optional(v.id("chatSessions")),
    force: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const doc = await portraitDoc(ctx, args.learningProfileId);
    if (doc?.refreshClaimedAt && now - doc.refreshClaimedAt < LEARNER_PORTRAIT_LIMITS.refreshLeaseMs) {
      return { claimed: false as const, reason: "in_progress" };
    }
    const processedThrough = doc?.processedThrough ?? 0;
    const messages = await unprocessedMessages(ctx, args.learningProfileId, processedThrough);
    const learnerMessages = messages.filter((message) => message.role === "user");
    const refresh = args.force
      ? learnerMessages.length > 0
      : shouldRefreshLearnerPortrait({
          unprocessedLearnerMessages: learnerMessages.length,
          currentConversationHasUnprocessedOnly: messages.every((message) => message.conversationId === args.currentConversationId),
        });
    if (!refresh) return { claimed: false as const, reason: "not_due" };
    if (doc) {
      await ctx.db.patch(doc._id, { refreshClaimedAt: now });
    } else {
      await ctx.db.insert("learnerPortraits", {
        learningProfileId: args.learningProfileId,
        notes: emptyLearnerPortraitNotes(),
        recentConversations: [],
        processedThrough: 0,
        refreshClaimedAt: now,
        updatedAt: now,
      });
    }
    return {
      claimed: true as const,
      claimedAt: now,
      portrait: portraitFromDoc(doc),
      kept: (doc?.kept ?? []).map(({ section, text }) => ({ section, text })),
      forgotten: (doc?.forgotten ?? []).map(({ section, text }) => ({ section, text })),
      messages,
      processedThrough: messages.at(-1)!.createdAt,
    };
  },
});

const saveRefresh = internalMutation({
  args: {
    learningProfileId: v.id("learningProfiles"),
    claimedAt: v.number(),
    notes: learnerPortraitNotesValidator,
    recentConversations: v.array(learnerPortraitConversationValidator),
    processedThrough: v.number(),
  },
  handler: async (ctx, args) => {
    const doc = await portraitDoc(ctx, args.learningProfileId);
    if (!doc || doc.refreshClaimedAt !== args.claimedAt) return { saved: false };
    const portrait = withLearnerAuthority(
      normalizeLearnerPortrait({ notes: args.notes, recentConversations: args.recentConversations }),
      doc.kept ?? [],
      doc.forgotten ?? [],
    );
    await ctx.db.patch(doc._id, {
      notes: portrait.notes,
      recentConversations: portrait.recentConversations,
      processedThrough: Math.max(doc.processedThrough, args.processedThrough),
      refreshClaimedAt: undefined,
      updatedAt: Date.now(),
    });
    return { saved: true };
  },
});

const releaseRefresh = internalMutation({
  args: { learningProfileId: v.id("learningProfiles"), claimedAt: v.number() },
  handler: async (ctx, args) => {
    const doc = await portraitDoc(ctx, args.learningProfileId);
    if (doc?.refreshClaimedAt === args.claimedAt) await ctx.db.patch(doc._id, { refreshClaimedAt: undefined });
    return null;
  },
});

export { getForPrompt, getWriterContext, claimRefresh, saveRefresh, releaseRefresh };
