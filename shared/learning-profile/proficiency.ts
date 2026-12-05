export type ProficiencyLevelId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Stable IDs: zero is A0 / CEFR Pre-A1; the existing A1–C2 IDs never shift. */
export const PROFICIENCY_LEVELS = [
  {
    id: 0,
    band: "A0",
    title: "Starting from zero",
    desc: "I'm beginning. I need help with my first words and exchanges.",
    icon: "🌱",
    vocabulary:
      "Introduce a few concrete, high-frequency words and useful chunks with immediate English meaning.",
    sentenceLength:
      "One short phrase at a time. Use clear, repeatable examples.",
    features:
      "Assume no prior knowledge. Keep instructions in English and model the first response.",
  },
  {
    id: 1,
    band: "A1",
    title: "First exchanges",
    desc: "I can introduce myself and handle very simple exchanges with help.",
    icon: "👋",
    vocabulary:
      "High-frequency words for people, places, time, needs, and familiar everyday situations.",
    sentenceLength: "Short, clear sentences with simple coordination.",
    features:
      "Concrete familiar situations. Slow, clear interaction with help and repetition available.",
  },
  {
    id: 2,
    band: "A2",
    title: "Everyday needs",
    desc: "I can manage familiar requests, shopping, and simple arrangements.",
    icon: "☕",
    vocabulary:
      "Everyday vocabulary for routines, services, work, family, and simple arrangements.",
    sentenceLength:
      "Short connected sentences with basic reasons and descriptions.",
    features:
      "Simple routine exchanges and descriptions of past experiences and immediate plans.",
  },
  {
    id: 3,
    band: "B1",
    title: "Independent daily life",
    desc: "I can handle common situations, describe experiences, and explain plans.",
    icon: "🗣️",
    vocabulary:
      "Familiar topics and personal interests with vocabulary for experiences, opinions, and reasons.",
    sentenceLength:
      "Connected sentences and straightforward subordinate clauses.",
    features:
      "Explain plans and opinions, tell experiences, and repair common communication problems.",
  },
  {
    id: 4,
    band: "B2",
    title: "Conversations and opinions",
    desc: "I can sustain discussion, explain viewpoints, and follow more complex material.",
    icon: "💬",
    vocabulary:
      "A broad range for concrete and abstract topics, arguments, and familiar professional contexts.",
    sentenceLength:
      "Natural connected discourse with controlled complex structures.",
    features:
      "Spontaneous discussion, detailed explanations, and advantages and disadvantages of alternatives.",
  },
  {
    id: 5,
    band: "C1",
    title: "Complex situations",
    desc: "I can communicate flexibly in demanding social and professional situations.",
    icon: "💡",
    vocabulary:
      "Broad, flexible vocabulary with register, idiomatic expression, and implicit meaning.",
    sentenceLength:
      "Clear, well-structured discourse with flexible syntax and cohesive devices.",
    features:
      "Demanding material, nuanced argument, and flexible social, academic, and professional use.",
  },
  {
    id: 6,
    band: "C2",
    title: "Precision and nuance",
    desc: "I can understand subtle meaning and express complex ideas precisely.",
    icon: "💎",
    vocabulary:
      "Precise language for subtle distinctions, synthesis, idiom, and varied registers.",
    sentenceLength:
      "Flexible, coherent discourse shaped to the purpose and audience.",
    features:
      "Synthesize sources, express finer shades of meaning, and repair difficulties smoothly. Do not equate proficiency with a native accent.",
  },
].map((level) => ({ ...level, level: `${level.band} - ${level.title}` }));

export function proficiencyDefinition(value: number) {
  return (
    PROFICIENCY_LEVELS.find((level) => level.id === value) ??
    PROFICIENCY_LEVELS[1]
  );
}

export function proficiencyBand(value: number) {
  return proficiencyDefinition(value).band;
}

/** The introductory A1 curriculum also teaches learners starting from zero. */
export function learningContentLevel(value: number) {
  return Math.max(1, Math.min(6, value));
}
