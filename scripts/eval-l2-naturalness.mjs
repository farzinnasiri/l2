// Runs L2's naturalness eval on the dev deployment and saves the transcripts and metrics.
// usage: node scripts/eval-l2-naturalness.mjs <label> [--levels=2,4] [--scenarios=gossip,opinion]
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const label = process.argv[2] ?? new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const flag = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1];
const args = {
  ...(flag("levels") ? { levels: flag("levels").split(",").map(Number) } : {}),
  ...(flag("scenarios") ? { scenarioIds: flag("scenarios").split(",") } : {}),
};

const output = execFileSync("pnpm", ["exec", "convex", "run", "domains/coaching/evals/naturalness:run", JSON.stringify(args)], {
  encoding: "utf8",
  maxBuffer: 32 * 1024 * 1024,
  stdio: ["ignore", "pipe", "inherit"],
});
const result = JSON.parse(output.slice(output.indexOf("{")));

const dir = "design-explorations/l2-redesign/naturalness-evals";
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/${label}.json`, JSON.stringify(result, null, 2));

const transcript = result.runs.map((run) => [
  `## ${run.scenario} (level ${run.level})`,
  ...run.turns.flatMap((turn) => [`me: ${turn.learner}`, `L2 [${turn.move ?? "?"}]: ${turn.l2.map((bubble) => `«${bubble}»`).join(" ")}`]),
].join("\n")).join("\n\n");
writeFileSync(`${dir}/${label}.md`, `${transcript}\n\n## metrics\n\n\`\`\`json\n${JSON.stringify(result.metrics, null, 2)}\n\`\`\`\n`);

console.log(transcript);
console.log(JSON.stringify(result.metrics, null, 2));
console.log(`\nsaved ${dir}/${label}.md`);
