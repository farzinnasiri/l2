import type { FunctionReturnType } from "convex/server";
import type { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import type { PracticeTask, PracticeTaskEvidence } from "@backend/domains/practice/logic";
import { localValue } from "@/platform/storage/local-value";

export type PracticeResult = FunctionReturnType<typeof api.domains.practice.interface.recordResult>;
export type PracticeSessionSnapshot = {
  id: Id<"practiceSessions">;
  terms: { _id: Id<"terms">; term: string }[];
};
export type PracticeCheckpoint =
  | { phase: "prepare"; session: PracticeSessionSnapshot }
  | {
      phase: "active";
      session: PracticeSessionSnapshot;
      tasks: PracticeTask[];
      index: number;
      results: PracticeResult[];
      evidence: Record<string, PracticeTaskEvidence>;
      pending?: PracticeTaskEvidence;
    }
  | { phase: "summary"; session: PracticeSessionSnapshot; results: PracticeResult[] };
export type SavedPractice = { entry: string; run: PracticeCheckpoint };

function storageKey(profileId: Id<"learningProfiles">) {
  return `l2:practice:checkpoint:v1:${profileId}`;
}

export function readPracticeCheckpoint(profileId: Id<"learningProfiles">): SavedPractice | null {
  try {
    const raw = localValue.get(storageKey(profileId));
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedPractice;
    const { run, entry } = saved;
    if (!run?.session?.id || !Array.isArray(run.session.terms) || typeof entry !== "string") return null;
    if (run.phase === "prepare") return saved;
    if (!Array.isArray(run.results)) return null;
    if (run.phase === "summary") return saved;
    if (run.phase !== "active" || !Array.isArray(run.tasks) || !Number.isInteger(run.index) ||
        !run.tasks[run.index]?.term?.id || !run.evidence) return null;
    return saved;
  } catch {
    return null;
  }
}

export function writePracticeCheckpoint(profileId: Id<"learningProfiles">, value: SavedPractice | null) {
  try {
    if (value) localValue.set(storageKey(profileId), JSON.stringify(value));
    else localValue.remove(storageKey(profileId));
    return true;
  } catch {
    return false;
  }
}
