import { v } from "convex/values";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../../../_generated/server";
import type { Doc, Id } from "../../../_generated/dataModel";
import {
  emptyLearnerPortraitNotes,
  LEARNER_PORTRAIT_LIMITS,
  normalizeLearnerPortrait,
  shouldRefreshLearnerPortrait,
  type LearnerPortrait,
} from "../../../../src/domains/coaching/learner-portrait";
import { learnerPortraitConversationValidator, learnerPortraitNotesValidator } from "./validators";
import { assignedAccessPlanKey } from "../../access/plans";

/** Conversations scanned per refresh, newest activity first. */
const SESSIONS_PER_REFRESH = 8;

async function portraitDoc(ctx: QueryCtx | MutationCtx, learningProfileId: Id<"learningProfiles">) {
  return await ctx.db.query("learnerPortraits")
    .withIndex("by_learningProfileId", (q) => q.eq("learningProfileId", learningProfileId))
    .unique();
}

function portraitFromDoc(doc: Doc<"learnerPortraits"> | null): LearnerPortrait {
  return doc
    ? normalizeLearnerPortrait({ notes: doc.notes, recentConversations: doc.recentConversations })
    : { notes: emptyLearnerPortraitNotes(), recentConversations: [] };
}

export type PortraitSourceMessage = {
  conversationId: Id<"chatSessions">;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
};

/**
 * Unprocessed messages from ordinary General Conversations, oldest first.
 * Only conversations whose learner messages are recall-eligible count, which
 * keeps surface chats, roleplay and other activities out of the portrait.
 */
async function unprocessedMessages(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  processedThrough: number,
) {
  const sessions = await ctx.db.query("chatSessions")
    .withIndex("by_learningProfileId_and_updatedAt", (q) => q
      .eq("learningProfileId", learningProfileId)
      .gt("updatedAt", processedThrough))
    .order("desc")
    .take(SESSIONS_PER_REFRESH);
  const messages: PortraitSourceMessage[] = [];
  for (const session of sessions) {
    const rows = await ctx.db.query("chatMessages")
      .withIndex("by_sessionId_and_createdAt", (q) => q
        .eq("sessionId", session._id)
        .gt("createdAt", processedThrough))
      .take(LEARNER_PORTRAIT_LIMITS.messagesPerRefresh);
    if (!rows.some((row) => row.role === "user" && row.recallEligible)) continue;
    for (const row of rows) {
      if (!row.content.trim() || row.ui) continue;
      messages.push({ conversationId: session._id, role: row.role, content: row.content, createdAt: row.createdAt });
    }
  }
  messages.sort((left, right) => left.createdAt - right.createdAt);
  let selected = messages.slice(0, LEARNER_PORTRAIT_LIMITS.messagesPerRefresh);
  const cutoff = messages[selected.length];
  // A learner message and its reply share createdAt; never split them across runs.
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
    const portrait = normalizeLearnerPortrait({ notes: args.notes, recentConversations: args.recentConversations });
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
