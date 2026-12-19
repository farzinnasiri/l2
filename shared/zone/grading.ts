import { matchPracticeAnswer } from "../practice/answer_matching";
import type { ZoneOutcome, ZoneReplyView, ZoneSay } from "./model";

export function gradeZoneReply(say: ZoneSay, reply: Pick<ZoneReplyView, "text" | "gap">, said: string): Exclude<ZoneOutcome, "skip"> {
  if (say === "tap" || !reply.gap) return "right";
  if (say === "fill") return said === reply.gap.word ? "right" : "miss";
  const matches = [reply.gap.word, reply.text].map((expected) => matchPracticeAnswer(said, expected));
  return matches.includes("exact") ? "right" : matches.includes("close") ? "close" : "miss";
}

export function zoneStep(outcome: ZoneOutcome, helped: boolean): ZoneOutcome {
  return outcome === "right" && helped ? "close" : outcome;
}
