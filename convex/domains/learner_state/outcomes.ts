import type { Doc, Id } from "../../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../../_generated/server";

export const DELAYED_TRANSFER_WINDOW_MS = 48 * 60 * 60 * 1000;
const RECENT_OUTCOME_LIMIT = 200;

type LearnerOutcome = Doc<"learnerOutcomes">;
type OutcomeResult = LearnerOutcome["result"];
type OutcomeBlocker = NonNullable<LearnerOutcome["blocker"]>;

export type RecordLearnerOutcomeInput = Omit<
  LearnerOutcome,
  "_id" | "_creationTime" | "evidenceKey" | "recordedAt"
> & { evidenceKey?: string; recordedAt?: number };

export async function recordLearnerOutcome(
  ctx: MutationCtx,
  input: RecordLearnerOutcomeInput,
): Promise<Id<"learnerOutcomes">> {
  const evidenceKey = input.evidenceKey
    ?? `${input.source}:${input.sourceSessionId}:${input.sourceTurnId}:${input.criterionKey}`;
  const existing = await ctx.db
    .query("learnerOutcomes")
    .withIndex("by_learningProfileId_and_evidenceKey", (q) => q
      .eq("learningProfileId", input.learningProfileId)
      .eq("evidenceKey", evidenceKey))
    .unique();
  const recordedAt = input.recordedAt ?? Date.now();

  if (!existing) return ctx.db.insert("learnerOutcomes", { ...input, evidenceKey, recordedAt });
  await ctx.db.patch("learnerOutcomes", existing._id, {
    result: input.result,
    support: input.support,
    blocker: input.blocker,
    rubricVersion: input.rubricVersion,
    recordedAt,
  });
  return existing._id;
}

type OutcomeObservation = Pick<LearnerOutcome,
  "attemptedAt" | "variantKey" | "responseModality" | "result" | "support" | "blocker"
>;
type OutcomeStatus = {
  stage: "none" | "modeled" | "assisted" | "independent" | "transferred";
  writtenTransferred: boolean;
  spokenTransferred: boolean;
  latestResult: OutcomeResult | null;
  latestBlocker: OutcomeBlocker | null;
  latestAttemptedAt: number | null;
  dueForTransferAt: number | null;
};
export type OutcomeSummary = OutcomeStatus & { outcomeKey: string };

export function deriveOutcomeStatus(observations: readonly OutcomeObservation[]): OutcomeStatus {
  let latest: OutcomeObservation | undefined;
  let baseline: OutcomeObservation | undefined;
  let assisted = false;
  const independent: OutcomeObservation[] = [];

  for (const observation of observations) {
    if (!latest || observation.attemptedAt > latest.attemptedAt) latest = observation;
    if (observation.result === "met" && observation.support === "none") {
      independent.push(observation);
      if (!baseline || observation.attemptedAt < baseline.attemptedAt) baseline = observation;
    } else if (
      observation.result === "partial"
      || (observation.result === "met" && observation.support !== "unknown")
    ) {
      assisted = true;
    }
  }

  let stage: OutcomeStatus["stage"] = latest ? "modeled" : "none";
  if (assisted) stage = "assisted";
  let writtenTransferred = false;
  let spokenTransferred = false;
  let dueForTransferAt: number | null = null;
  if (baseline) {
    const nextTransferAt = baseline.attemptedAt + DELAYED_TRANSFER_WINDOW_MS;
    for (const observation of independent) {
      if (observation.attemptedAt < nextTransferAt || observation.variantKey === baseline.variantKey) continue;
      if (observation.responseModality === "typed") writtenTransferred = true;
      else spokenTransferred = true;
    }
    stage = writtenTransferred || spokenTransferred ? "transferred" : "independent";
    if (stage === "independent") dueForTransferAt = nextTransferAt;
  }

  return {
    stage,
    writtenTransferred,
    spokenTransferred,
    latestResult: latest?.result ?? null,
    latestBlocker: latest?.blocker ?? null,
    latestAttemptedAt: latest?.attemptedAt ?? null,
    dueForTransferAt,
  };
}

function isDueForTransfer(summary: OutcomeSummary, now: number): boolean {
  return summary.dueForTransferAt !== null && summary.dueForTransferAt <= now;
}

function focusPriority(summary: OutcomeSummary, now: number): number {
  if (summary.latestBlocker !== null) return 0;
  if (isDueForTransfer(summary, now)) return 1;
  if (summary.stage === "assisted") return 2;
  return 3;
}

function compareOutcomes(a: OutcomeSummary, b: OutcomeSummary, now: number): number {
  return focusPriority(a, now) - focusPriority(b, now)
    || (b.latestAttemptedAt ?? -Infinity) - (a.latestAttemptedAt ?? -Infinity)
    || a.outcomeKey.localeCompare(b.outcomeKey, "en");
}

export async function listProfileOutcomeSummaries(
  ctx: QueryCtx,
  learningProfileId: Id<"learningProfiles">,
  now: number,
): Promise<OutcomeSummary[]> {
  const observations = await ctx.db
    .query("learnerOutcomes")
    .withIndex("by_learningProfileId_and_attemptedAt", (q) => q
      .eq("learningProfileId", learningProfileId)
      .lte("attemptedAt", now))
    .order("desc")
    .take(RECENT_OUTCOME_LIMIT);
  const grouped = new Map<string, LearnerOutcome[]>();
  for (const observation of observations) {
    const group = grouped.get(observation.outcomeKey);
    if (group) group.push(observation);
    else grouped.set(observation.outcomeKey, [observation]);
  }
  return Array.from(grouped, ([outcomeKey, group]) => ({
    outcomeKey,
    ...deriveOutcomeStatus(group),
  })).sort((a, b) => compareOutcomes(a, b, now));
}

export type ActiveOutcomeFocus = {
  promptLine: string | null;
  dueOutcomeKey: string | null;
  latestBlocker: OutcomeBlocker | null;
  allowRepeatOutcomeKey: string | null;
};

const blockerGuidance: Record<OutcomeBlocker, string> = {
  heard_choice: "check which option they heard",
  retrieve_reply: "give them time to retrieve a reply",
  repair: "give them a chance to ask for clarification",
  register: "let the relationship guide their wording",
};

export function buildActiveOutcomeFocusPrompt(
  summaries: readonly OutcomeSummary[],
  now: number,
): ActiveOutcomeFocus {
  const focus = summaries.filter((summary) => focusPriority(summary, now) < 3)
    .sort((a, b) => compareOutcomes(a, b, now))[0];
  if (!focus) {
    return { promptLine: null, dueOutcomeKey: null, latestBlocker: null, allowRepeatOutcomeKey: null };
  }

  const label = /^(?:[a-z]{2,3}:)?([a-z0-9]+(?:[-_][a-z0-9]+)*)$/i
    .exec(focus.outcomeKey)?.[1].replace(/[-_]/g, " ");
  const guidance = focus.latestBlocker
    ? `and ${blockerGuidance[focus.latestBlocker]}`
    : "without hints";
  const makeLine = (exchange: string) => `If it fits, offer ${exchange} ${guidance}.`;
  const namedLine = label ? makeLine(`a changed exchange for ${label}`) : null;
  // One ASCII byte per character gives a conservative upper bound for byte-level tokens.
  const promptLine = namedLine && namedLine.length <= 100
    ? namedLine
    : makeLine("a changed exchange");
  return {
    promptLine,
    dueOutcomeKey: isDueForTransfer(focus, now) ? focus.outcomeKey : null,
    latestBlocker: focus.latestBlocker,
    allowRepeatOutcomeKey: focus.outcomeKey,
  };
}
