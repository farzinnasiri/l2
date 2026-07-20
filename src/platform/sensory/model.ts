export const L2_EXPRESSIONS = [
  "neutral",
  "happy",
  "sad",
  "angry",
  "confused",
  "suspicious",
  "wideEyed",
  "pokerFace",
  "oneEyeClosed",
  "sideEye",
  "playful",
  "surprised",
  "sleepy",
  "winking",
  "thinking",
  "excited",
] as const;

export type L2Expression = (typeof L2_EXPRESSIONS)[number];
