import { v, type Infer } from "convex/values";

const mbtiTypes = ["ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ"] as const;

export const partnerPersonalityProfileValidator = v.object({
  type: v.union(...mbtiTypes.map((type) => v.literal(type))),
  extraversion: v.number(), intuition: v.number(), feeling: v.number(), perceiving: v.number(),
});
export type PartnerPersonalityProfile = Infer<typeof partnerPersonalityProfileValidator>;
type Axis = "extraversion" | "intuition" | "feeling" | "perceiving";
const axes: Axis[] = ["extraversion", "intuition", "feeling", "perceiving"];

// Fiction-writing preferences, not psychological assessments. Unrelated qualities leave axes open.
const traitPreferences: Record<string, Partial<Record<Axis, number>>> = {
  Outgoing: { extraversion: 1 }, Sociable: { extraversion: 1 },
  Curious: { intuition: 1 }, Creative: { intuition: 1 },
  Warm: { feeling: 1 }, Gentle: { feeling: 1 }, Supportive: { feeling: 1 },
  Direct: { feeling: -1 }, Ambitious: { perceiving: -1 },
  Easygoing: { perceiving: 1 }, Adventurous: { perceiving: 1 }, Playful: { perceiving: 1 },
};

function preferences(personality: string) {
  const traits = [...new Set(personality.split("·").map((trait) => trait.trim()).filter(Boolean))];
  return axes.map((axis) => {
    const choices = traits.map((trait) => traitPreferences[trait]?.[axis] ?? 0).filter(Boolean);
    return { axis, direction: Math.sign(choices.reduce((sum, value) => sum + value, 0)),
      balanced: choices.length > 0 && choices.includes(-1) && choices.includes(1) };
  });
}

export function eligiblePersonalityTypes(personality: string) {
  const choices = preferences(personality);
  return mbtiTypes.filter((type) => choices.every(({ direction }, index) =>
    direction === 0 || ("ENFP"[index] === type[index]) === (direction > 0)));
}

/** Scores run from 0 to 100 toward E, N, F and P; scores below 50 lean toward I, S, T and J. */
export function samplePersonalityProfile(personality: string, random: () => number = Math.random): PartnerPersonalityProfile {
  const eligible = eligiblePersonalityTypes(personality);
  const type = eligible[Math.floor(random() * eligible.length)];
  const scores = preferences(personality).map(({ balanced }, index) => {
    const strength = balanced ? 51 + Math.floor(random() * 10) : 55 + Math.floor(random() * 36);
    return "ENFP"[index] === type[index] ? strength : 100 - strength;
  });
  return { type, extraversion: scores[0], intuition: scores[1], feeling: scores[2], perceiving: scores[3] };
}

export function revisePersonalityProfile(previous: PartnerPersonalityProfile, previousTraits: string, nextTraits: string): PartnerPersonalityProfile {
  const before = preferences(previousTraits);
  const scores = preferences(nextTraits).map(({ axis, direction, balanced }, index) => {
    const current = previous[axis];
    if (before[index].direction === direction && before[index].balanced === balanced) return current;
    if (balanced && direction === 0) return current > 50 ? 55 : 45;
    if (direction === 0 || (current > 50) === (direction > 0)) return current;
    return 100 - current;
  });
  const code = scores.map((score, index) => score > 50 ? "ENFP"[index] : "ISTJ"[index]).join("");
  const type = mbtiTypes.find((candidate) => candidate === code)!;
  return { type, extraversion: scores[0], intuition: scores[1], feeling: scores[2], perceiving: scores[3] };
}
