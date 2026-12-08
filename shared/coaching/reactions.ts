export const L2_REACTIONS = ["❤️", "😂", "🔥", "👀", "👏", "😮", "🤔", "🥲"] as const;

export type L2Reaction = (typeof L2_REACTIONS)[number];

export function isL2Reaction(value: unknown): value is L2Reaction {
  return typeof value === "string" && (L2_REACTIONS as readonly string[]).includes(value);
}
