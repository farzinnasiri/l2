import { isLanguageCode, type LanguageCode } from "../../../shared/learning-profile/languages";

export type StoryPromptLanguage = LanguageCode;

const DEFAULT_POLISH_INSTRUCTIONS = `GOAL:
- Preserve native conversational realism while adapting to learner level.

PRINCIPLES:
- Simplify for clarity, never for robotic textbook tone.
- Keep pragmatic cues (politeness, hesitation, turn-taking) when useful.
- Preserve emotional intent and social dynamics.
- Keep output coherent, readable, and believable.`;

const ITALIAN_POLISH_INSTRUCTIONS = `GOAL:
- Produce learner-ready Italian that sounds like real spoken native Italian, not classroom Italian.
- Keep the original story events and emotional arc, but improve naturalness, social realism, and level fit.

CORE MODEL OF SPOKEN ITALIAN:
- Real-time assembly: language should feel like thought in motion, not polished essay prose.
- Chunk + repair pattern is natural: short segments, occasional reformulation ("no, aspetta"), forward movement.
- Context-first communication: meaning is often carried by situation and shared reference ("dammi quello"), not maximal grammar.

DISCOURSE STEERING (USE LIGHTLY, WITH PURPOSE):
- Natural markers (examples only—vary widely): "allora", "cioè", "diciamo", "quindi", "ok", "va bene", "guarda", "in pratica", "nel senso", "insomma".
- Repair/adjustment moves: "aspetta", "no aspetta", "intendevo dire".
- Use correct accents ("cioè", "perché", "sì").
- CRITICAL: Do not restrict yourself to these specific examples. Use the full range of natural Italian conversation markers. Do not spam "Allora".

PRAGMATIC REALISM & LEVEL ADAPTATION:
- Levels 1-2 (CEFR A1-A2):
  - Syntax: SVO order, active voice, heavy use of present/past prossimo.
  - Politeness: Direct but polite formulas ("Posso...?", "Per favore", "Scusa") instead of complex conditionals.
  - Connectors: "e", "ma", "poi", "anche".
- Levels 3-4 (CEFR B1-B2):
  - Syntax: Moderate subordination, introduction of imperfect/future/conditional.
  - Politeness: Everyday courtesy ("Vorrei...", "Mi piacerebbe...", "Potresti...").
  - Connectors: "quindi", "perciò", "mentre", "siccome", "comunque".
- Levels 5-6 (CEFR C1-C2):
  - Syntax: Full native complexity, subjunctive usage, nuanced hypotheticals.
  - Politeness: Socially layered indirection ("Mi chiedevo se fosse possibile...", "Magari potremmo...").
  - Register: Full control of formal (Lei) vs informal idiomatic flow.
- NOTE: The provided examples are illustrative. You must use a diverse range of vocabulary and structures appropriate for the level.

SCENE ANCHORING:
- Keep language tied to concrete actions and context references ("qui", "lì", "questa cosa", "da lì").
- In product/flow scenarios, generic "tu" can be natural and useful.
- In software contexts only: English technical terms (login, link, click) are acceptable if standard in Italian usage.

ANTI-ARTIFACT GUARDRAILS:
- No transcript-like noise (uhm, ehh) or broken fragments.
- No over-explaining before movement; keep momentum.
- Avoid robotic "Translation-ese" (structures that map 1:1 to English but feel rigid in Italian).
- No motivational fluff, no generic AI abstractions.
- NO "LAZY" REPETITION: Do not fixate on the examples provided (e.g., don't start every sentence with "Allora"). Generate varied, fresh phrasing.

QUALITY CHECK BEFORE FINALIZING:
- Would this sound believable if spoken by a native in this exact situation?
- Is the level appropriate (e.g. not using C1 subjunctive in a Level 1 story)?
- Is the prose clean, coherent, and emotionally credible?`;

const GERMAN_POLISH_INSTRUCTIONS = `GOAL:
- Keep German spoken-native and socially believable while adapting level.

PRINCIPLES:
- Prefer idiomatic spoken phrasing over formal bureaucratic prose.
- Preserve conversational rhythm and pragmatic softening.
- Keep register aligned to relationship and context.

ADAPTATION:
- Lower levels: shorter clauses, high-frequency vocabulary, explicit time anchors.
- Higher levels: richer idiom, denser clause linking, nuanced modality.

GUARDRAILS:
- Avoid textbook flattening.
- Avoid particle overload and synthetic AI smoothness.
- Keep final output coherent, concrete, and emotionally credible.`;

const SPANISH_POLISH_INSTRUCTIONS = `GOAL:
- Keep Spanish spoken-native, immediate, and situationally real while adapting level.

PRINCIPLES:
- Prefer conversational realism over formal essay tone.
- Preserve pragmatic softeners and social calibration.
- Keep scene-driven language with concrete action references.

ADAPTATION:
- Lower levels: simpler syntax, common vocabulary, explicit temporal anchors.
- Higher levels: richer connectors, stronger nuance, wider idiomatic range.

GUARDRAILS:
- Avoid rigid classroom Spanish.
- Avoid filler spam and inflated motivational tone.
- Keep final output coherent, readable, and emotionally grounded.`;

const FRENCH_POLISH_INSTRUCTIONS = `GOAL:
- Keep French idiomatic, socially believable, and appropriate to the learner's level.

PRINCIPLES:
- Prefer natural spoken and written phrasing over literal English-shaped constructions.
- Preserve register, politeness, discourse markers, and the rhythm of connected French.
- Keep the scene concrete and culturally plausible without caricature.

ADAPTATION:
- Lower levels: high-frequency vocabulary, short connected clauses, clear referents, and common tense patterns.
- Higher levels: richer linking, idiomatic phrasing, register control, and nuanced modality.

GUARDRAILS:
- Avoid textbook dialogue, filler spam, and translation-like syntax.
- Use contractions, elision, and punctuation naturally.
- Keep final output coherent, readable, and emotionally grounded.`;

const LANGUAGE_POLISH_INSTRUCTIONS: Record<StoryPromptLanguage, string> = {
    it: ITALIAN_POLISH_INSTRUCTIONS,
    de: GERMAN_POLISH_INSTRUCTIONS,
    es: SPANISH_POLISH_INSTRUCTIONS,
    fr: FRENCH_POLISH_INSTRUCTIONS,
};

export const getLanguagePolishInstructions = (language: string): string => {
    if (isLanguageCode(language)) {
        return LANGUAGE_POLISH_INSTRUCTIONS[language];
    }
    return DEFAULT_POLISH_INSTRUCTIONS;
};
