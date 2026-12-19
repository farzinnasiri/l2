export const L2_REACTIONS = ["❤️", "😂", "🔥", "👀", "👏", "😮", "🤔", "🥲"] as const;

export type L2Reaction = (typeof L2_REACTIONS)[number];

