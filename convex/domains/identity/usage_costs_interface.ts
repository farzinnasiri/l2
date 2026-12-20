import { v } from "convex/values";
import { query, type QueryCtx } from "../../_generated/server";
import type { Doc } from "../../_generated/dataModel";
import { requireUserId } from "./interface";

const RECENT_CONVERSATIONS = 60;
const PREVIEW_MESSAGES = 6;

const FEATURE_LABELS: Record<string, string> = {
  coaching: "Chat replies",
  chat_translation: "Translations",
  translation: "Translations",
  conversation_recall_index: "Remembering conversations",
  conversation_recall_retrieval: "Recalling past conversations",
  general_chat_focus_opening: "Conversation Focus",
  production_assistance: "Help while writing",
  notification_reply: "Replies to notifications",
  learner_portrait: "What L2 knows about you",
  roleplay_setup: "Roleplay setup",
  roleplay_turn: "Roleplay",
  roleplay_coach: "Roleplay coaching",
  roleplay_review: "Roleplay review",
  roleplay_situation_read: "Roleplay situations",
  roleplay_suggestion: "Roleplay suggestions",
  scene_description_generation: "Scene description",
  scene_description_chat: "Scene description chat",
  scene_description_review: "Scene description review",
  scene_description_help: "Scene description help",
  practice_help: "Practice help",
  guided_learning: "Guided learning",
  guided_learning_review: "Guided learning review",
  reading: "Reading",
  reading_import: "Reading import",
  reading_lab_generation: "Reading Lab",
  reading_lab_quick_gloss: "Reading Lab look-ups",
  term_meaning: "Look up",
  term_meanings: "Look up",
  phrase_pack_generation: "Phrase packs",
  phrase_pack_meaning: "Phrase pack meanings",
  pronunciation_phonetics: "Pronunciation",
  practice_preparation: "Practice",
  initial_term_preparation: "First words",
  make_challenge: "Challenges",
  life_encounter_turn: "Life",
  life_memory: "Life memories",
  zone_photo: "In the Zone photos",
  zone_writer: "In the Zone",
  zone_reply: "In the Zone",
  examination_listening: "Assessment",
  examination_review: "Assessment",
  examination_transcription: "Assessment",
  speaking_delegated_response: "Speaking",
};

function featureLabel(feature: string) {
  const known = FEATURE_LABELS[feature];
  if (known) return known;
  const words = feature.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function featureBreakdown(featureCosts: Record<string, number>) {
  const byLabel = new Map<string, number>();
  for (const [feature, costUsd] of Object.entries(featureCosts)) {
    const label = featureLabel(feature);
    byLabel.set(label, (byLabel.get(label) ?? 0) + costUsd);
  }
  return [...byLabel].map(([label, costUsd]) => ({ label, costUsd })).sort((a, b) => b.costUsd - a.costUsd);
}

async function conversationPreview(ctx: QueryCtx, total: Doc<"aiCostBuckets">) {
  if (!total.chatSessionId) return undefined;
  const opening = await ctx.db
    .query("chatMessages")
    .withIndex("by_sessionId_and_sequence", (q) => q.eq("sessionId", total.chatSessionId!))
    .take(PREVIEW_MESSAGES);
  const first = opening.find((message) => message.role === "user" && message.content.trim())
    ?? opening.find((message) => message.content.trim());
  return first?.content.trim().replace(/\s+/g, " ").slice(0, 90);
}

const costLine = v.object({ label: v.string(), costUsd: v.number() });

export const summary = query({
  args: {},
  returns: v.object({
    totalUsd: v.number(),
    calls: v.number(),
    unpricedCalls: v.number(),
    inputTokens: v.number(),
    outputTokens: v.number(),
    since: v.union(v.number(), v.null()),
    conversations: v.array(v.object({
      bucket: v.string(),
      kind: v.union(v.literal("conversation"), v.literal("speaking")),
      preview: v.union(v.string(), v.null()),
      firstAt: v.number(),
      lastAt: v.number(),
      costUsd: v.number(),
      calls: v.number(),
      unpricedCalls: v.number(),
      features: v.array(costLine),
    })),
    other: v.array(v.object({ label: v.string(), costUsd: v.number(), calls: v.number() })),
    appTotalUsd: v.union(v.number(), v.null()),
  }),
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const user = await ctx.db.get(userId);
    const sessions: Doc<"aiCostBuckets">[] = [];
    const other = new Map<string, { costUsd: number; calls: number }>();
    let totalUsd = 0, calls = 0, unpricedCalls = 0, inputTokens = 0, outputTokens = 0;
    let since: number | null = null;
    for await (const total of ctx.db.query("aiCostBuckets").withIndex("by_userId_and_lastAt", (q) => q.eq("userId", userId)).order("desc")) {
      totalUsd += total.costUsd;
      calls += total.calls;
      unpricedCalls += total.unpricedCalls;
      inputTokens += total.inputTokens;
      outputTokens += total.outputTokens;
      since = since === null ? total.firstAt : Math.min(since, total.firstAt);
      if (total.kind === "other") {
        for (const line of featureBreakdown(total.featureCosts)) {
          const sum = other.get(line.label) ?? { costUsd: 0, calls: 0 };
          other.set(line.label, { costUsd: sum.costUsd + line.costUsd, calls: sum.calls + total.calls });
        }
      } else if (sessions.length < RECENT_CONVERSATIONS) {
        sessions.push(total);
      }
    }
    let appTotalUsd: number | null = null;
    if (user?.role === "admin") {
      appTotalUsd = 0;
      for await (const total of ctx.db.query("aiCostBuckets").withIndex("by_lastAt")) appTotalUsd += total.costUsd;
    }
    const conversations = await Promise.all(sessions.map(async (total) => ({
      bucket: total.bucket,
      kind: total.kind === "speaking" ? "speaking" as const : "conversation" as const,
      preview: (await conversationPreview(ctx, total)) ?? null,
      firstAt: total.firstAt,
      lastAt: total.lastAt,
      costUsd: total.costUsd,
      calls: total.calls,
      unpricedCalls: total.unpricedCalls,
      features: featureBreakdown(total.featureCosts),
    })));
    return {
      totalUsd,
      calls,
      unpricedCalls,
      inputTokens,
      outputTokens,
      since,
      conversations,
      other: [...other].map(([label, sum]) => ({ label, ...sum })).sort((a, b) => b.costUsd - a.costUsd),
      appTotalUsd,
    };
  },
});
