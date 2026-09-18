import fs from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import OpenAI from "openai";

const sourcePath = new URL("../src/domains/guided-learning/communication-catalog.ts", import.meta.url);
const outputPath = new URL("../convex/domains/guided_learning/communication-authoring.generated.json", import.meta.url);
const languageNames = { it: "Italian", es: "Spanish", fr: "French", de: "German" };
const levels = [
  [1, "A1", "Beginner 1"], [2, "A2", "Beginner 2"],
  [3, "B1", "Intermediate 1"], [4, "B2", "Intermediate 2"],
  [5, "C1", "Advanced 1"], [6, "C2", "Advanced 2"],
];

async function loadFamilies() {
  const source = await fs.readFile(sourcePath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled, {
    module: loadedModule, exports: loadedModule.exports,
    require(id) {
      if (id.includes("learning-profile/languages")) {
        return { LANGUAGES: Object.fromEntries(Object.entries(languageNames).map(([key, label]) => [key, { label }])) };
      }
      return {};
    },
  });
  return loadedModule.exports.COMMUNICATION_FAMILIES;
}

const requirementSchema = {
  type: "object", additionalProperties: false,
  required: ["idSuffix", "outcome", "focus", "examples", "commonErrors", "acceptableEvidence", "evidenceMode"],
  properties: {
    idSuffix: { type: "string", enum: ["meaning", "interaction", "register"] },
    outcome: { type: "string" },
    focus: { type: "array", minItems: 1, maxItems: 4, items: { type: "string" } },
    examples: { type: "array", minItems: 2, maxItems: 3, items: {
      type: "object", additionalProperties: false, required: ["target", "english"],
      properties: { target: { type: "string" }, english: { type: "string" } },
    } },
    commonErrors: { type: "array", minItems: 1, maxItems: 3, items: { type: "string" } },
    acceptableEvidence: { type: "string" },
    evidenceMode: { type: "string", enum: ["text", "listening", "speech"] },
  },
};
const schema = {
  type: "object", additionalProperties: false, required: ["topics"],
  properties: { topics: { type: "array", items: {
    type: "object", additionalProperties: false, required: ["key", "requirements"],
    properties: {
      key: { type: "string" },
      requirements: { type: "array", minItems: 3, maxItems: 3, items: requirementSchema },
    },
  } } },
};

const families = await loadFamilies();
const topics = Object.entries(languageNames).flatMap(([languageCode, languageName]) =>
  levels.flatMap(([levelId, cefr, levelLabel]) =>
    families.flatMap((family) => family.targets.map((target) => ({
      key: `${languageCode}.communication.${family.id}.${target.id}.l${levelId}`,
      languageCode, languageName, levelId, cefr, levelLabel,
      family: family.label, target: target.label, outcome: target.outcome,
    }))),
  ),
);

function validate(batch, result) {
  const expected = new Set(batch.map((item) => item.key));
  const actual = new Map(result?.topics?.map((item) => [item.key, item]) ?? []);
  if (actual.size !== expected.size) throw new Error("Wrong topic count.");
  for (const key of expected) {
    const topic = actual.get(key);
    if (!topic) throw new Error(`Missing ${key}.`);
    if (topic.requirements.map((item) => item.idSuffix).join(",") !== "meaning,interaction,register") {
      throw new Error(`Invalid requirement IDs for ${key}.`);
    }
    for (const item of topic.requirements) {
      if (item.examples.length < 2 || item.examples.some((example) => !example.target.trim() || !example.english.trim())) {
        throw new Error(`Invalid examples for ${key}.${item.idSuffix}.`);
      }
    }
  }
}

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const batches = [];
for (let index = 0; index < topics.length; index += 12) batches.push(topics.slice(index, index + 12));
const generated = {};
let cursor = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (cursor < batches.length) {
    const batchIndex = cursor++;
    const batch = batches[batchIndex];
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await client.chat.completions.create({
          model: "gpt-5.6-luna", reasoning_effort: "medium", max_completion_tokens: 16000,
          messages: [{ role: "user", content: `Author three stored requirements for each curated adult communication target below.
Keep every key exact and return suffixes in meaning, interaction, register order. Calibrate scope sharply to the supplied CEFR level. The meaning requirement proves the selected target, interaction proves adaptation to an unplanned reply or repair, and register proves suitable directness and social intent. Use natural standard ${batch[0].languageName} as taught in schools; no dialect or accent imitation. Each requirement needs 2-3 short target-language examples with exact English meanings, concrete common errors, and observable evidence. A1/A2 examples must be immediately usable and simple; higher levels may add precision, tact, implication, and reformulation. Do not describe generic fluency and do not broaden one target into its whole family. Use text evidence for this chat-based iteration; actual listening and speech evidence is a separate capability.\n${JSON.stringify(batch)}` }],
          response_format: { type: "json_schema", json_schema: { name: "communication_authoring", strict: true, schema } },
        });
        const content = response.choices[0]?.message?.content;
        if (!content) throw new Error("Empty response.");
        const result = JSON.parse(content);
        validate(batch, result);
        for (const topic of result.topics) generated[topic.key] = topic.requirements;
        process.stdout.write(`authored ${batchIndex + 1}/${batches.length}\n`);
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
        process.stderr.write(`batch ${batchIndex + 1} attempt ${attempt} failed: ${error.message}\n`);
      }
    }
    if (lastError) throw lastError;
  }
}));
await fs.writeFile(outputPath, `${JSON.stringify(Object.fromEntries(topics.map((topic) => [topic.key, generated[topic.key]])), null, 2)}\n`);
process.stdout.write(`wrote ${topics.length} topics to ${outputPath.pathname}\n`);
