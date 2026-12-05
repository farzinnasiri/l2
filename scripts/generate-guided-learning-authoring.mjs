import fs from "node:fs/promises";
import vm from "node:vm";
import ts from "typescript";
import OpenAI from "openai";

const catalogPath = new URL(
  "../convex/domains/guided_learning/essentials_catalog.ts",
  import.meta.url,
);
const outputPath = new URL(
  "../convex/domains/guided_learning/essentials-authoring.generated.json",
  import.meta.url,
);
const italianReviewPath = new URL(
  "../convex/domains/guided_learning/italian-authoring-review.json",
  import.meta.url,
);

// Preserve reviewed corrections when generating again; the offline mode updates
// only these known entries without regenerating the rest of the curriculum.
async function applyItalianReview(generated) {
  const review = JSON.parse(await fs.readFile(italianReviewPath, "utf8"));
  for (const [topicId, requirements] of Object.entries(review)) {
    for (const [requirementId, fields] of Object.entries(requirements)) {
      if (!topicId.startsWith("it.") || !generated[topicId]?.[requirementId]) {
        throw new Error(`Unknown Italian review requirement ${requirementId}.`);
      }
      const updated = { ...generated[topicId][requirementId], ...fields };
      if (updated.examples.length < 2 || !updated.commonErrors.length) {
        throw new Error(`Incomplete Italian review for ${requirementId}.`);
      }
      generated[topicId][requirementId] = updated;
    }
  }
  return generated;
}

if (process.argv.includes("--apply-italian-review")) {
  const generated = JSON.parse(await fs.readFile(outputPath, "utf8"));
  await fs.writeFile(outputPath, `${JSON.stringify(await applyItalianReview(generated), null, 2)}\n`);
  process.stdout.write("Applied reviewed Italian corrections without model calls.\n");
  process.exit(0);
}

async function loadTopics() {
  const source = await fs.readFile(catalogPath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled, {
    module: loadedModule,
    exports: loadedModule.exports,
    require() {
      throw new Error("The essentials catalogue must have type-only imports.");
    },
  });
  return loadedModule.exports.LANGUAGE_ESSENTIAL_TOPICS;
}

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["topics"],
  properties: {
    topics: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["topicId", "requirements"],
        properties: {
          topicId: { type: "string" },
          requirements: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["requirementId", "examples", "commonErrors"],
              properties: {
                requirementId: { type: "string" },
                examples: {
                  type: "array",
                  minItems: 2,
                  maxItems: 3,
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["target", "english"],
                    properties: {
                      target: { type: "string" },
                      english: { type: "string" },
                    },
                  },
                },
                commonErrors: {
                  type: "array",
                  minItems: 1,
                  maxItems: 3,
                  items: { type: "string" },
                },
              },
            },
          },
        },
      },
    },
  },
};

function promptFor(topics) {
  return `You are authoring checked reference models for an adult language-learning curriculum.

Return exactly one entry for every supplied topic and requirement ID. Keep IDs byte-for-byte identical.

For each requirement:
- Write 2 or 3 short, natural examples in the topic's target language and accurate English meanings.
- Each example must directly demonstrate that requirement's forms, meanings, or contrast. Do not merely discuss the grammar.
- Keep A1/A2 vocabulary concrete and familiar. At B1/B2 use practical adult situations. At C1/C2 use precise but natural standard language.
- Use the standard language taught in schools: Italy, Spain, France, or Germany according to languageCode. A valid standard alternative must not be called wrong.
- Write 1 to 3 concise common-error descriptions. Name the actual wrong form or misunderstanding and its correction. Do not use generic advice such as "avoid mistakes".
- Distinguish a grammatical error, a context-dependent interpretation, and an optional stylistic alternative. Never change the intended person, recipient, time, or certainty while claiming to correct form. Do not transfer English grammar or punctuation restrictions into the target language.
- Respect the chapter exclusion. Do not introduce dialect production, regional accent grading, obsolete productive forms, or material assigned to another chapter.
- English meanings should translate the example, including its relevant contrast, rather than explain it.
- For receptive, pronunciation, stress, spelling, punctuation, or interaction requirements, provide a minimal pair, contrast, or micro-exchange that genuinely models the evidence.

Curriculum batch:
${JSON.stringify(topics)}`;
}

function validateBatch(inputTopics, result) {
  if (!result || !Array.isArray(result.topics)) {
    throw new Error("Generator returned no topics array.");
  }
  const expectedTopics = new Map(inputTopics.map((topic) => [topic.id, topic]));
  const actualTopics = new Map(result.topics.map((topic) => [topic.topicId, topic]));
  if (actualTopics.size !== expectedTopics.size) {
    throw new Error("Generator returned a different number of topics.");
  }
  for (const [topicId, expected] of expectedTopics) {
    const actual = actualTopics.get(topicId);
    if (!actual) throw new Error(`Missing generated topic ${topicId}.`);
    const expectedRequirements = new Set(expected.requirements.map((item) => item.id));
    const actualRequirements = new Map(
      actual.requirements.map((item) => [item.requirementId, item]),
    );
    if (actualRequirements.size !== expectedRequirements.size) {
      throw new Error(`Wrong requirement count for ${topicId}.`);
    }
    for (const requirementId of expectedRequirements) {
      const requirement = actualRequirements.get(requirementId);
      if (!requirement) throw new Error(`Missing ${requirementId}.`);
      if (
        !Array.isArray(requirement.examples)
        || requirement.examples.length < 2
        || requirement.examples.length > 3
        || requirement.examples.some(
          (item) => !item.target?.trim() || !item.english?.trim(),
        )
        || !Array.isArray(requirement.commonErrors)
        || requirement.commonErrors.length < 1
        || requirement.commonErrors.some((item) => !item?.trim())
      ) {
        throw new Error(`Incomplete authoring for ${requirementId}.`);
      }
    }
  }
}

const topics = await loadTopics();
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const batches = [];
for (let index = 0; index < topics.length; index += 6) {
  batches.push(topics.slice(index, index + 6));
}

const generated = {};
let cursor = 0;
const workers = Array.from({ length: 3 }, async () => {
  while (cursor < batches.length) {
    const batchIndex = cursor++;
    const batch = batches[batchIndex];
    let lastError;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const response = await client.chat.completions.create({
          model: "gpt-6-luna",
          reasoning_effort: "low",
          max_completion_tokens: 14000,
          messages: [{ role: "user", content: promptFor(batch) }],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "guided_learning_authoring",
              strict: true,
              schema,
            },
          },
        });
        const content = response.choices[0]?.message?.content;
        if (!content) throw new Error("Generator returned an empty response.");
        const result = JSON.parse(content);
        validateBatch(batch, result);
        for (const topic of result.topics) {
          generated[topic.topicId] = Object.fromEntries(
            topic.requirements.map((item) => [item.requirementId, {
              examples: item.examples,
              commonErrors: item.commonErrors,
            }]),
          );
        }
        process.stdout.write(`authored ${batchIndex + 1}/${batches.length}\n`);
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
        process.stderr.write(
          `batch ${batchIndex + 1} attempt ${attempt} failed: ${error.message}\n`,
        );
      }
    }
    if (lastError) throw lastError;
  }
});

await Promise.all(workers);
const ordered = Object.fromEntries(
  topics.map((topic) => [topic.id, generated[topic.id]]),
);
await fs.writeFile(outputPath, `${JSON.stringify(await applyItalianReview(ordered), null, 2)}\n`);
process.stdout.write(`wrote ${topics.length} topics to ${outputPath.pathname}\n`);
