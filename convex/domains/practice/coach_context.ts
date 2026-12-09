import { ConvexError } from "convex/values";
import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import {
  L2_SURFACE_LIMITS,
  type CoachSurfaceContextDraft,
  type CoachSurfaceRef,
} from "../coaching/presence/model";
import { generateTasks } from "../../../shared/practice/logic";
import { createRecallPrompt } from "../../../shared/practice/recall";
import { termId, type Term } from "../../../shared/vocabulary/model";

type PracticeSurfaceRef = Extract<CoachSurfaceRef, { kind: "practice" }>;

function termFromDoc(doc: Doc<"terms">): Term {
  return {
    id: termId(String(doc._id)),
    term: doc.term,
    termLower: doc.termLower,
    meanings: doc.meanings,
    notes: doc.notes,
    favorite: doc.favorite,
    status: doc.status,
    reviewCount: doc.reviewCount,
    lastReviewedAt: doc.lastReviewedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

function taskPrompt(task: ReturnType<typeof generateTasks>[number]) {
  const meaning = task.term.meanings[task.meaningIndex];
  const example = meaning.examples[task.exampleIndex];
  if (task.type === "sentence-scramble") {
    return `Reconstruct this sentence from word tiles: ${task.prompt.answerWords.join(" ")}`;
  }
  if (task.type === "audio-recall") {
    return task.response === "typing"
      ? "Listen to an unrevealed sentence and type what was heard."
      : "Listen to an unrevealed sentence and reconstruct it from word tiles.";
  }
  const prompt = createRecallPrompt({
    context: task.type === "context-inference" ? example?.text : undefined,
    term: task.term.term,
    translation: meaning.translation,
  });
  const how = task.response === "typing" ? "type it from memory" : "choose it from options";
  if (prompt.kind === "meaning") return `Recall the term for: ${prompt.translation} (${how})`;
  return `Infer the hidden term from: ${prompt.parts.map((part) => part.isHidden ? "___" : part.text).join("")} (${how})`;
}

export async function resolvePracticeCoachContext(
  ctx: QueryCtx,
  learningProfile: Doc<"learningProfiles">,
  surface: PracticeSurfaceRef,
): Promise<CoachSurfaceContextDraft> {
  if (!surface.practiceSessionId) {
    return {
      kind: "practice",
      label: "Practice",
      facts: [
        "No active Practice Session or Practice Task is available yet.",
        "Available Practice modes: Smart balances SRS for retention; Newest prioritizes recently added terms; Hardest prioritizes struggling terms; Random shuffles eligible terms for variety.",
      ],
      transientState: [`The interface reports the Practice phase as ${surface.phase}.`],
      material: [],
      omissions: [],
    };
  }

  const session = await ctx.db.get(surface.practiceSessionId);
  if (!session || session.learningProfileId !== learningProfile._id) {
    throw new ConvexError("Practice Session is unavailable");
  }
  const termDocs = (await Promise.all(session.termIds.map((termId) => ctx.db.get(termId))))
    .filter((term): term is Doc<"terms"> => Boolean(
      term && term.learningProfileId === learningProfile._id && !term.isArchived,
    ));
  let term: Doc<"terms"> | null = null;
  if (surface.termId) {
    if (!session.termIds.includes(surface.termId)) throw new ConvexError("Practice term is unavailable");
    term = await ctx.db.get(surface.termId);
    if (!term || term.learningProfileId !== learningProfile._id || term.isArchived) {
      throw new ConvexError("Practice term is unavailable");
    }
  }
  const tasks = generateTasks(termDocs.map(termFromDoc), String(session._id));
  const task = surface.taskId ? tasks.find((candidate) => candidate.id === surface.taskId) : undefined;
  if (surface.taskId && !task) throw new ConvexError("Practice Task is unavailable");
  if (task && surface.termId && task.term.id !== String(surface.termId)) {
    throw new ConvexError("Practice Task does not match the current term");
  }
  if (task && surface.taskType && task.type !== surface.taskType) {
    throw new ConvexError("Practice Task type is stale");
  }
  const attempt = surface.attempt?.trim().slice(0, L2_SURFACE_LIMITS.maxAttemptChars);
  const contextPhrases = term
    ? term.meanings.flatMap((meaning) => meaning.examples.map((example) => example.text))
      .slice(0, 3)
    : [];

  return {
    kind: "practice",
    label: "Practice Session",
    facts: [
      `Session status: ${session.status}; mode: ${session.mode}.`,
      `Session progress: ${session.completedTermIds.length} of ${session.termIds.length} terms completed.`,
      ...(task ? [
        `Current Practice Task ID: ${task.id}; type: ${task.type}.`,
        `Current Practice Task prompt: ${taskPrompt(task)}.`,
      ] : []),
      ...(term ? [
        `Current term: ${term.term}.`,
        `Meanings: ${term.meanings.slice(0, 5).map((meaning) => meaning.translation).join("; ")}.`,
        `Persisted review evidence: review level ${term.status}, ${term.reviewCount} recorded review(s), and this term is ${session.completedTermIds.includes(term._id) ? "completed" : "not completed"} in this Practice Session. This is scheduling evidence, not proof of mastery.`,
      ] : ["No current term reference was supplied."]),
    ],
    transientState: [
      `The interface reports the Practice phase as ${surface.phase}.`,
      ...(surface.revealed !== undefined ? [`The interface reports that the learner has ${surface.revealed ? "revealed" : "not revealed"} the answer.`] : []),
      ...(surface.outcome ? [`The interface reports the current result as ${surface.outcome}.`] : []),
    ],
    material: [
      ...(contextPhrases.length > 0 ? [{ label: "term examples", text: contextPhrases.join("\n"), kind: "product_content" as const }] : []),
      ...(attempt ? [{ label: "learner's current attempt", text: attempt, kind: "learner_input" as const }] : []),
    ],
    omissions: surface.attempt && surface.attempt.length > L2_SURFACE_LIMITS.maxAttemptChars
      ? [{ code: "input_truncated", message: "The learner attempt was truncated to the page-context limit." }]
      : [],
  };
}
