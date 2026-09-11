import type { Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

function readingPreview(item: {
  hook?: string;
  topic?: string;
  paragraphs: Array<{ text: string }>;
}) {
  return (
    item.hook ||
    item.paragraphs[0]?.text ||
    item.topic ||
    "Continue the next unread piece from L2."
  );
}

export async function readingChatHomeSummary(
  ctx: QueryCtx | MutationCtx,
  learningProfileId: Id<"learningProfiles">,
  todayStart: number,
) {
  const readings = await ctx.db
    .query("digestItems")
    .withIndex("by_learningProfileId_and_isDeleted_and_createdAt", (q) =>
      q.eq("learningProfileId", learningProfileId).eq("isDeleted", false),
    )
    .order("desc")
    .take(200);
  const unreadReadings = readings
    .filter((item) => item.status !== "complete")
    .sort((a, b) => b.createdAt - a.createdAt);
  return {
    readings,
    unreadDelivered: unreadReadings.length,
    completedPieces: readings.filter((item) => item.status === "complete").length,
    completedToday: readings.filter(
      (item) =>
        item.status === "complete" &&
        (item.completedAt ?? item.lastReadAt ?? item.createdAt) >= todayStart,
    ).length,
    inboxItems: unreadReadings.slice(0, 3).map((item) => ({
      id: item._id,
      title: item.title,
      preview: readingPreview(item).slice(0, 240),
    })),
  };
}
