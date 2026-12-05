export const ROLEPLAY_PACE_ALGORITHM_VERSION = "pace_v1" as const;

export type RoleplayPaceBand = "fluid" | "on_pace" | "deliberate" | "stalled";

export type RoleplayResponseTiming = {
  wallMs: number;
  activeMs: number;
  targetMs: number;
  systemWaitMs: number;
  usedCoach: boolean;
  usedTranslation: boolean;
  algorithmVersion: typeof ROLEPLAY_PACE_ALGORITHM_VERSION;
};

export type RoleplayPaceTurn = {
  turnIndex: number;
  activeMs: number;
  targetMs: number;
  ratio: number;
  band: RoleplayPaceBand;
  assisted: boolean;
};

export type RoleplayPaceSummary = {
  eligibleTurns: number;
  onPaceTurns: number;
  medianActiveMs: number;
  medianTargetMs: number;
  medianRatio: number;
  turns: RoleplayPaceTurn[];
};

type PaceTargetInput = {
  baseSeconds: number;
  promptText: string;
  pressure: "gentle" | "realistic" | "chaotic";
  difficulty?: "simple" | "adaptive" | "challenge";
  sceneChanged?: boolean;
};

const PRESSURE_FACTOR: Record<PaceTargetInput["pressure"], number> = {
  gentle: 1.08,
  realistic: 1,
  chaotic: 0.92,
};

const DIFFICULTY_FACTOR: Record<NonNullable<PaceTargetInput["difficulty"]>, number> = {
  simple: 1.15,
  adaptive: 1,
  challenge: 0.88,
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function roundedMs(value: number) {
  return Math.round(value / 1000) * 1000;
}

export function calculateRoleplayPaceTargetMs(input: PaceTargetInput): number {
  const baseSeconds = clamp(input.baseSeconds, 30, 60);
  const words = input.promptText.trim().split(/\s+/).filter(Boolean).length;
  const questions = Math.min(3, (input.promptText.match(/\?/g) ?? []).length);
  const concreteDetails = Math.min(4, (input.promptText.match(/\b\d+(?::\d+)?\b/g) ?? []).length);
  const choices = Math.min(
    3,
    (input.promptText.match(/\b(?:or|oppure|o|oder|ou|oppure)\b/giu) ?? []).length,
  );

  // The scenario seed represents an average 12-word, single-intent turn.
  const messageFactor = clamp(
    0.75
      + Math.min(words, 40) * 0.025
      + questions * 0.07
      + concreteDetails * 0.035
      + choices * 0.05
      + (input.sceneChanged ? 0.08 : 0),
    0.72,
    1.55,
  );
  const difficultyFactor = DIFFICULTY_FACTOR[input.difficulty ?? "adaptive"];
  const pressureFactor = PRESSURE_FACTOR[input.pressure];

  return roundedMs(clamp(baseSeconds * 1000 * messageFactor * difficultyFactor * pressureFactor, 15_000, 90_000));
}

export function roleplayPaceBand(activeMs: number, targetMs: number): RoleplayPaceBand {
  const ratio = targetMs > 0 ? activeMs / targetMs : 1;
  if (ratio <= 0.65) return "fluid";
  if (ratio <= 1.15) return "on_pace";
  if (ratio <= 1.6) return "deliberate";
  return "stalled";
}

export function normalizeRoleplayResponseTiming(input: {
  wallMs: number;
  activeMs?: number;
  targetMs: number;
  systemWaitMs?: number;
  usedCoach: boolean;
  usedTranslation: boolean;
}): RoleplayResponseTiming {
  const wallMs = clamp(Math.round(input.wallMs), 0, 10 * 60_000);
  const activeMs = clamp(Math.round(input.activeMs ?? wallMs), 0, wallMs);

  return {
    wallMs,
    activeMs,
    targetMs: clamp(Math.round(input.targetMs), 15_000, 90_000),
    systemWaitMs: clamp(Math.round(input.systemWaitMs ?? 0), 0, wallMs),
    usedCoach: input.usedCoach,
    usedTranslation: input.usedTranslation,
    algorithmVersion: ROLEPLAY_PACE_ALGORITHM_VERSION,
  };
}

function median(values: number[]) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[middle - 1] + sorted[middle]) / 2)
    : sorted[middle];
}

export function summarizeRoleplayPace(
  messages: Array<{ turnIndex: number; responseTiming?: RoleplayResponseTiming }>,
): RoleplayPaceSummary | undefined {
  const turns = messages
    .filter((message): message is { turnIndex: number; responseTiming: RoleplayResponseTiming } => Boolean(message.responseTiming))
    .map((message) => {
      const timing = message.responseTiming;
      const ratio = timing.targetMs > 0 ? timing.activeMs / timing.targetMs : 1;
      return {
        turnIndex: message.turnIndex,
        activeMs: timing.activeMs,
        targetMs: timing.targetMs,
        ratio: Math.round(ratio * 100) / 100,
        band: roleplayPaceBand(timing.activeMs, timing.targetMs),
        assisted: timing.usedCoach || timing.usedTranslation,
      };
    });

  if (turns.length === 0) return undefined;

  return {
    eligibleTurns: turns.length,
    onPaceTurns: turns.filter((turn) => turn.ratio <= 1.15).length,
    medianActiveMs: median(turns.map((turn) => turn.activeMs)),
    medianTargetMs: median(turns.map((turn) => turn.targetMs)),
    medianRatio: Math.round(median(turns.map((turn) => turn.ratio * 100))) / 100,
    turns,
  };
}
