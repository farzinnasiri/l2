import { ConvexError } from "convex/values";
import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";
import { requireOwnedLearningProfile } from "../learning_profile/interface";

export const READING_LIST_LIMIT = 100;

type ReadingStoreCtx = QueryCtx | MutationCtx;
type LearningProfileId = Id<"learningProfiles">;

export function localDateString(timezoneOffsetMinutes = 0, now = Date.now()) {
  const localTime = new Date(now - timezoneOffsetMinutes * 60_000);
  const year = localTime.getUTCFullYear();
  const month = String(localTime.getUTCMonth() + 1).padStart(2, "0");
  const day = String(localTime.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function readingWordStats(
  paragraphs: Array<{ sentences: Array<{ text: string }> }>,
) {
  let wordCount = 0;
  for (const paragraph of paragraphs) {
    for (const sentence of paragraph.sentences) {
      wordCount += sentence.text.split(/\s+/).filter(Boolean).length;
    }
  }
  return {
    wordCount,
    estimatedReadTime: Math.ceil((wordCount / 100) * 60 * 1.5),
  };
}

export async function requireOwnedReading(
  ctx: MutationCtx,
  id: Id<"digestItems">,
) {
  const reading = await ctx.db.get(id);
  if (!reading) throw new ConvexError("Reading not found");
  const { userId } = await requireOwnedLearningProfile(ctx, reading.learningProfileId);
  return { reading, userId };
}

export async function unreadReadings(
  ctx: ReadingStoreCtx,
  learningProfileId: LearningProfileId,
) {
  const unread = await ctx.db
    .query("digestItems")
    .withIndex("by_learningProfileId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("isDeleted", false).eq("status", "unread"),
    )
    .order("desc")
    .take(READING_LIST_LIMIT);
  const inProgress = await ctx.db
    .query("digestItems")
    .withIndex("by_learningProfileId_and_isDeleted_and_status_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("isDeleted", false).eq("status", "in_progress"),
    )
    .order("desc")
    .take(READING_LIST_LIMIT);
  return [...unread, ...inProgress]
    .filter((reading) => reading.origin !== "imported")
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function currentDailyDeliveryState(
  ctx: ReadingStoreCtx,
  learningProfileId: LearningProfileId,
  timezoneOffsetMinutes = 0,
) {
  const today = localDateString(timezoneOffsetMinutes);
  const unread = await unreadReadings(ctx, learningProfileId);
  const hasStale = unread.some((reading) => reading.generatedForDate < today);
  const log = await ctx.db
    .query("digestLogs")
    .withIndex("by_learningProfileId_and_date", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("date", today),
    )
    .unique();
  return { today, unread, hasStale, generatedCount: log?.generatedCount ?? 0, log };
}

export type DailyReadingInput = Pick<
  Doc<"digestItems">,
  "title" | "topic" | "paragraphs" | "generatedForDate"
> & Pick<Doc<"digestItems">, "hook" | "medium" | "sources" | "meta">;

export async function insertDailyReading(
  ctx: MutationCtx,
  learningProfileId: LearningProfileId,
  input: DailyReadingInput,
) {
  const stats = readingWordStats(input.paragraphs);
  const id = await ctx.db.insert("digestItems", {
    learningProfileId,
    title: input.title,
    topic: input.topic,
    hook: input.hook,
    medium: input.medium,
    sources: input.sources,
    paragraphs: input.paragraphs,
    meta: input.meta,
    origin: "daily",
    wordCount: stats.wordCount,
    estimatedReadTime: stats.estimatedReadTime,
    status: "unread",
    readProgress: 0,
    currentSentenceIndex: 0,
    isBookmarked: false,
    isDeleted: false,
    generatedForDate: input.generatedForDate,
    lastReadAt: null,
    completedAt: null,
    createdAt: Date.now(),
  });
  return await ctx.db.get(id);
}

export async function insertImportedReading(
  ctx: MutationCtx,
  input: {
    learningProfileId: LearningProfileId;
    kind: "text" | "images" | "pdf";
    model: string;
    title: string;
    topic: string;
    paragraphs: Doc<"digestItems">["paragraphs"];
  },
) {
  const stats = readingWordStats(input.paragraphs);
  return await ctx.db.insert("digestItems", {
    learningProfileId: input.learningProfileId,
    title: input.title,
    topic: input.topic,
    paragraphs: input.paragraphs,
    medium: `imported_${input.kind}`,
    origin: "imported",
    importKind: input.kind,
    importModel: input.model,
    ...stats,
    status: "unread",
    readProgress: 0,
    currentSentenceIndex: 0,
    isBookmarked: false,
    isDeleted: false,
    generatedForDate: new Date().toISOString().slice(0, 10),
    lastReadAt: null,
    completedAt: null,
    createdAt: Date.now(),
  });
}
