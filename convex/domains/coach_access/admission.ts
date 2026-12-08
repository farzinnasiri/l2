import type { Doc } from "../../_generated/dataModel";
import type { QueryCtx } from "../../_generated/server";
import { coachCapabilityDefinition } from "./capabilities";
import type { CoachCapability, CoachPolicySettings } from "./model";

export type Refusal =
  | "COACH_CAPABILITY_UNAVAILABLE"
  | "COACH_SESSION_BUDGET_EXHAUSTED"
  | "COACH_DAILY_SESSION_BUDGET_EXHAUSTED"
  | "COACH_DAILY_BUDGET_EXHAUSTED"
  | "AI_DAILY_LIMIT_REACHED";

export type DayUsage = Pick<Doc<"coachUsageDays">, "limitedTurnsReserved" | "limitedTurnsUsed" | "limitedSessionsUsed"> | null;

export type GeneralTurn = {
  countsAsLimitedSession: boolean;
  startsSession: boolean;
  sessionTurnsUsed: number;
  inFlightTurns: number;
};

export const NEW_CONVERSATION_TURN: GeneralTurn = {
  countsAsLimitedSession: true,
  startsSession: true,
  sessionTurnsUsed: 0,
  inFlightTurns: 0,
};

export function flowRefusal(settings: CoachPolicySettings, capability: CoachCapability): Refusal | null {
  const flow = coachCapabilityDefinition(capability).structuredFlow;
  return flow && !settings.enabledStructuredFlows.includes(flow) ? "COACH_CAPABILITY_UNAVAILABLE" : null;
}

export function generalTurnRefusal(settings: CoachPolicySettings, usage: DayUsage, turn: GeneralTurn): Refusal | null {
  if (turn.countsAsLimitedSession && turn.sessionTurnsUsed + turn.inFlightTurns >= settings.limitedGeneralTurnsPerSession) {
    return "COACH_SESSION_BUDGET_EXHAUSTED";
  }
  if (turn.startsSession && (usage?.limitedSessionsUsed ?? 0) >= settings.limitedSessionsPerLocalDay) {
    return "COACH_DAILY_SESSION_BUDGET_EXHAUSTED";
  }
  const consumed = (usage?.limitedTurnsReserved ?? 0) + (usage?.limitedTurnsUsed ?? 0);
  return consumed >= settings.limitedGeneralTurnsPerLocalDay ? "COACH_DAILY_BUDGET_EXHAUSTED" : null;
}

export function aiRefusal(settings: CoachPolicySettings, capability: CoachCapability, usedToday: number): Refusal | null {
  const ai = coachCapabilityDefinition(capability).ai;
  if (!ai) return null;
  return usedToday >= (settings.operationalAiLimits[ai.kind] ?? ai.fallbackDailyLimit) ? "AI_DAILY_LIMIT_REACHED" : null;
}

export async function generalTurnFor(
  ctx: Pick<QueryCtx, "db">,
  conversation: Doc<"chatSessions">,
  input: { localDate: string; surface: boolean; settings: CoachPolicySettings },
): Promise<GeneralTurn> {
  const countsAsLimitedSession = !input.surface;
  const startsSession = countsAsLimitedSession && conversation.limitedAccessLocalDate !== input.localDate;
  const sessionTurnsUsed = startsSession ? 0 : conversation.limitedTurnsUsed ?? 0;
  const limit = input.settings.limitedGeneralTurnsPerSession;
  if (!countsAsLimitedSession || startsSession || limit <= 0) {
    return { countsAsLimitedSession, startsSession, sessionTurnsUsed, inFlightTurns: 0 };
  }
  const pending = await Promise.all((["reserved", "result_persisted"] as const).map((status) =>
    ctx.db.query("coachAccessClaims")
      .withIndex("by_generalChatSessionId_and_localDate_and_status", (q) =>
        q.eq("generalChatSessionId", conversation._id).eq("localDate", input.localDate).eq("status", status))
      .filter((q) => q.and(q.eq(q.field("accessMode"), "limited"), q.eq(q.field("capability"), "general_conversation")))
      .take(limit),
  ));
  return { countsAsLimitedSession, startsSession, sessionTurnsUsed, inFlightTurns: pending[0].length + pending[1].length };
}
