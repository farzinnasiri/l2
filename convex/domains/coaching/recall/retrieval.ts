"use node";

import type { ActionCtx } from "../../../_generated/server";
import type { Id } from "../../../_generated/dataModel";
import { internal } from "../../../_generated/api";
import { CONVERSATION_RECALL_LIMITS } from "../../../../src/domains/coaching/policy";
import {
  CONVERSATION_RECALL_EMBEDDING_VERSION,
  embedConversationRecallText,
} from "../../../platform/ai/embeddings";
import { withL2AiTrace } from "../../../platform/observability/ai_telemetry";
import {
  conversationRecallSearchText,
  conversationRecallVectorPartition,
  selectConversationRecallCandidates,
  shouldRetrieveConversationRecall,
  type ConversationRecallCandidate,
} from "./policy";

export type ConversationRecallDiagnostics = {
  status: "matched" | "no_match" | "skipped" | "failed";
  retrieval: "hybrid" | "vector" | "lexical" | "none";
  lexicalCandidates: number;
  vectorCandidates: number;
  excerptCount: number;
  characters: number;
  embeddingFailed: boolean;
};

function emptyRecall(
  status: ConversationRecallDiagnostics["status"],
  embeddingFailed = false,
) {
  return {
    excerpts: [],
    diagnostics: {
      status,
      retrieval: "none",
      lexicalCandidates: 0,
      vectorCandidates: 0,
      excerptCount: 0,
      characters: 0,
      embeddingFailed,
    } satisfies ConversationRecallDiagnostics,
  };
}

export async function retrieveConversationRecall(
  ctx: ActionCtx,
  input: {
    currentConversationId: Id<"chatSessions">;
    learningProfileId: Id<"learningProfiles">;
    correlationId: string;
    query: string;
  },
) {
  if (!shouldRetrieveConversationRecall(input.query)) return emptyRecall("skipped");
  const searchText = conversationRecallSearchText(input.query);
  let vectorResults: Array<{ _id: Id<"conversationRecallChunks">; _score: number }> = [];
  let embeddingFailed = false;
  try {
    const embedding = await withL2AiTrace({
      actorId: String(input.learningProfileId),
      feature: "conversation_recall_retrieval",
      sessionId: String(input.currentConversationId),
      correlationId: input.correlationId,
      contentPolicy: "metadata_only",
      properties: {
        "conversation_recall.embedding_version": CONVERSATION_RECALL_EMBEDDING_VERSION,
      },
    }, async () => await embedConversationRecallText(input.query));
    vectorResults = await ctx.vectorSearch("conversationRecallChunks", "by_embedding", {
      vector: embedding,
      limit: CONVERSATION_RECALL_LIMITS.candidateFetchLimitPerMethod,
      filter: (q) => q.eq("vectorPartition", conversationRecallVectorPartition(
        String(input.learningProfileId),
        CONVERSATION_RECALL_EMBEDDING_VERSION,
      )),
    });
  } catch (error) {
    embeddingFailed = true;
    console.warn("Conversation recall embedding failed; using lexical retrieval", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
  }

  try {
    const hydrated = await ctx.runQuery(internal.domains.coaching.recall.interface.loadCandidates, {
      currentConversationId: input.currentConversationId,
      expectedLearningProfileId: input.learningProfileId,
      searchText,
      vectorIds: vectorResults.map((result) => result._id),
      embeddingVersion: CONVERSATION_RECALL_EMBEDDING_VERSION,
      oldestSourceCreatedAt: Date.now() - CONVERSATION_RECALL_LIMITS.sourceMaxAgeMs,
    });
    const candidates = new Map<string, ConversationRecallCandidate>();
    hydrated.lexical.forEach((candidate, lexicalRank) => {
      candidates.set(String(candidate.id), { ...candidate, id: String(candidate.id), sourceConversationId: String(candidate.sourceConversationId), lexicalRank });
    });
    hydrated.vector.forEach((candidate, vectorRank) => {
      const id = String(candidate.id);
      const vectorScore = vectorResults.find((result) => result._id === candidate.id)?._score;
      candidates.set(id, {
        ...candidates.get(id),
        ...candidate,
        id,
        sourceConversationId: String(candidate.sourceConversationId),
        vectorRank,
        vectorScore,
      });
    });
    const selected = selectConversationRecallCandidates([...candidates.values()]);
    const diagnostics: ConversationRecallDiagnostics = {
      status: selected.length ? "matched" : "no_match",
      retrieval: hydrated.lexical.length && hydrated.vector.length
        ? "hybrid"
        : hydrated.vector.length ? "vector" : hydrated.lexical.length ? "lexical" : "none",
      lexicalCandidates: hydrated.lexical.length,
      vectorCandidates: hydrated.vector.length,
      excerptCount: selected.length,
      characters: selected.reduce((total, excerpt) => total + excerpt.text.length, 0),
      embeddingFailed,
    };
    return { excerpts: selected, diagnostics };
  } catch (error) {
    console.warn("Conversation recall retrieval failed", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    return emptyRecall("failed", embeddingFailed);
  }
}
