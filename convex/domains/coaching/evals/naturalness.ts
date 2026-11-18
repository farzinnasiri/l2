"use node";

import { v } from "convex/values";
import { internalAction } from "../../../_generated/server";
import { generateCoachReply } from "../reply";
import type { CoachMessage } from "../../../../src/domains/coaching/model";
import type { CoachProfile } from "../../../../src/domains/coaching/model-runtime";
import { NATURALNESS_SCENARIOS } from "../../../../src/domains/coaching/natural-speech/eval-scenarios";
import { naturalSpeechPack } from "../../../../src/domains/coaching/natural-speech/packs";
import { naturalnessReport } from "../../../../src/domains/coaching/natural-speech/metrics";

/** A synthetic learner: only the fields the conversation prompts read. Nothing is stored. */
function evalProfile(proficiencyLevel: number, learningLanguage: string) {
  return {
    _id: "eval-user",
    displayName: "Sam",
    birthYear: 1995,
    learningProfileId: "eval-profile",
    learningLanguage,
    proficiencyLevel,
    interestAreas: [],
    interests: [],
    coachStyle: 1,
    desiredLanguageSelf: { contexts: ["friendships"], qualities: ["quick_witted"] },
    languageArchetype: null,
    trainingRhythm: "steady",
    exposureChannels: [],
    accessPlanKey: "base",
  } as unknown as CoachProfile;
}

/**
 * Dev eval: runs the scripted naturalness scenarios through L2's real general-conversation stack
 * and returns the transcripts with surface metrics. Writes nothing. Run with
 * `node scripts/eval-l2-naturalness.mjs`.
 */
export const run = internalAction({
  args: {
    levels: v.optional(v.array(v.number())),
    scenarioIds: v.optional(v.array(v.string())),
  },
  handler: async (_ctx, args) => {
    const levels = args.levels ?? [2, 4];
    const scenarios = NATURALNESS_SCENARIOS.filter((scenario) => !args.scenarioIds || args.scenarioIds.includes(scenario.id));
    const runs = await Promise.all(scenarios.flatMap((scenario) => levels.map(async (level) => {
      const profile = evalProfile(level, scenario.language);
      const history: CoachMessage[] = [];
      const turns: Array<{ learner: string; l2: string[]; move?: string }> = [];
      for (const learner of scenario.learnerTurns) {
        const reply = await generateCoachReply({
          profile,
          learningLanguage: scenario.language,
          userMessage: learner,
          history: [...history],
          flow: { kind: "general" },
          timeZone: "Europe/Rome",
        });
        const bubbles = reply.bubbles?.length ? reply.bubbles : [reply.content];
        turns.push({ learner, l2: bubbles, move: reply.move?.kind });
        const at = new Date();
        history.push({ id: `u${history.length}`, role: "user", content: learner, createdAt: at });
        for (const bubble of bubbles) history.push({ id: `a${history.length}`, role: "assistant", content: bubble, createdAt: at });
      }
      return { scenario: scenario.id, level, turns };
    })));
    const byLanguage = new Map<string, string[][]>();
    for (const run of runs) {
      const language = scenarios.find((scenario) => scenario.id === run.scenario)!.language;
      byLanguage.set(language, [...(byLanguage.get(language) ?? []), ...run.turns.map((turn) => turn.l2)]);
    }
    const metrics = Object.fromEntries([...byLanguage].map(([language, replies]) => [language, naturalnessReport(replies, naturalSpeechPack(language)!)]));
    return { runs, metrics };
  },
});
