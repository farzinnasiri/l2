import { z } from "zod";
import type { SceneExample, SceneExplanation, SceneSayHelp, SceneStructure, SceneWord } from "../../../../shared/scene-description/model";
import { structuredOutput } from "../../../platform/ai/service";
import type { CoachProfile } from "../../coaching/model_runtime";
import {
  explainPracticeReply,
  practiceHelpMessages,
  practiceHelpOptions,
  practiceSayHelp,
  type PracticeHelpContext,
} from "../../coaching/prompts/practice-help.prompt";
import { sceneExampleSchema, sceneFactsPrompt, sceneWordSchema, tidyExample, tidyWords, type SceneFacts } from "./lesson.prompt";

type HelpInput = { profile: CoachProfile; language: string; scene: SceneFacts; transcript: string };

const wordsSchema = z.object({ words: z.array(sceneWordSchema) });

/** Describe a scene's side of the shared help: the picture is the situation, and L2 asks about it. */
function sceneHelp(input: HelpInput): PracticeHelpContext {
  return {
    profile: input.profile,
    language: input.language,
    activity: "describing a picture",
    facts: sceneFactsPrompt(input.scene),
    counterpart: "L2",
    transcript: input.transcript,
    rules: "Never claim to know what is in the image beyond the scene above.",
    workload: "sceneDescriptionHelp",
    surface: "scene_description",
  };
}

export async function explainCorrection(input: HelpInput): Promise<SceneExplanation> {
  return await explainPracticeReply(sceneHelp(input));
}

export async function findMoreWords(input: HelpInput & { known: string[] }): Promise<SceneWord[]> {
  const context = sceneHelp(input);
  const result = await structuredOutput(wordsSchema, practiceHelpMessages(context, `Give six more useful words or short phrases for this scene, above all for the part they are talking about now. Nouns with their article, verbs in the base form. They already have these, so don't repeat them: ${input.known.join(", ")}.`), {
    ...practiceHelpOptions(context, "words"), temperature: 0.5, maxTokens: 500,
  });
  return tidyWords(result.words, 6);
}

export async function findStructureExample(input: HelpInput & { structure: SceneStructure }): Promise<SceneExample> {
  const { structure } = input;
  const context = sceneHelp(input);
  const result = await structuredOutput(sceneExampleSchema, practiceHelpMessages(context, `Write one more short sentence that uses "${structure.pattern}" (${structure.name}), about a different detail of this scene, with its translation. Don't repeat: ${structure.examples.map((example) => example.text).join(" / ")}`), {
    ...practiceHelpOptions(context, "example"), temperature: 0.7, maxTokens: 250,
  });
  return tidyExample(result);
}

export async function helpToSay(input: HelpInput & { meaning?: string; draft?: string }): Promise<SceneSayHelp> {
  return await practiceSayHelp({ ...sceneHelp(input), meaning: input.meaning, draft: input.draft });
}
