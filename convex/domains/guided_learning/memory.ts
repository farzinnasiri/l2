import type { Doc } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";
import {
  GUIDED_LEARNING_MEMORY_MAX_EVIDENCE,
  applyGuidedLearningMemoryAdjustment,
} from "../../../src/domains/guided-learning/policy";

export function guidedLearningTargetKey(target: Doc<"guidedLearningSessions">["request"]["target"]) {
  if (target.id !== "custom") return `catalog:${target.categoryId}:${target.id}`;
  const label = target.label.toLocaleLowerCase("en-US")
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
  return `custom:${label || "learning-target"}`;
}

function normalizeEvidence(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

function mergeEvidence(input: {
  previous: Doc<"guidedLearningMemories">["evidence"];
  additions: string[];
  sessionId: Doc<"guidedLearningSessions">["_id"];
  now: number;
}) {
  const seen = new Set(input.previous.map((item) => normalizeEvidence(item.text)));
  const additions = input.additions.flatMap((text) => {
    const normalized = normalizeEvidence(text);
    if (!normalized || seen.has(normalized)) return [];
    seen.add(normalized);
    return [{ text, sourceSessionId: input.sessionId, createdAt: input.now }];
  });
  return [...input.previous, ...additions].slice(-GUIDED_LEARNING_MEMORY_MAX_EVIDENCE);
}

export async function applyGuidedLearningReview(
  ctx: MutationCtx,
  session: Doc<"guidedLearningSessions">,
  update: {
    coverageGain: number;
    confidenceAdjustment: number;
    evidence: string[];
  },
) {
  const targetKey = guidedLearningTargetKey(session.request.target);
  const existing = await ctx.db.query("guidedLearningMemories")
    .withIndex("by_learningProfileId_and_targetKey", (q) => q
      .eq("learningProfileId", session.learningProfileId)
      .eq("targetKey", targetKey))
    .unique();
  const now = Date.now();
  const adjustment = applyGuidedLearningMemoryAdjustment({
    previousCoverage: existing?.coverage ?? 0,
    previousConfidence: existing?.confidence ?? 0,
    coverageGain: update.coverageGain,
    confidenceAdjustment: update.confidenceAdjustment,
  });
  const values = {
    learningProfileId: session.learningProfileId,
    targetKey,
    target: session.request.target,
    sessionCount: (existing?.sessionCount ?? 0) + 1,
    coverage: adjustment.coverage,
    confidence: adjustment.confidence,
    evidence: mergeEvidence({
      previous: existing?.evidence ?? [],
      additions: update.evidence,
      sessionId: session._id,
      now,
    }),
    latestCoverageGain: adjustment.coverageGain,
    latestConfidenceAdjustment: adjustment.confidenceAdjustment,
    latestSessionId: session._id,
    updatedAt: now,
  };
  if (existing) {
    await ctx.db.patch(existing._id, values);
    return await ctx.db.get(existing._id);
  }
  const id = await ctx.db.insert("guidedLearningMemories", { ...values, createdAt: now });
  return await ctx.db.get(id);
}
