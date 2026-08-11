import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Papa from "papaparse";

const catalogDirectory = path.dirname(fileURLToPath(import.meta.url));
const outputPath = process.argv[2];

if (!outputPath) {
  throw new Error("Usage: node build-convex-import.mjs <output.jsonl>");
}

const sources = [
  { language: "fr", label: "French", file: "french_top_1000_everyday_words.csv" },
  { language: "de", label: "German", file: "german_top_1000_everyday_words.csv" },
  { language: "it", label: "Italian", file: "italian_top_1000_everyday_words.csv" },
  { language: "es", label: "Spanish", file: "spanish_top_1000_everyday_words.csv" },
];

function required(row, field, source, rowNumber) {
  const value = row[field]?.trim();
  if (!value) {
    throw new Error(`${source.file}:${rowNumber} is missing ${field}`);
  }
  return value;
}

function parseExample(value, source, rowNumber, exampleNumber) {
  const lines = value.split(/\r?\n/);
  if (lines.length !== 2 || lines.some((line) => !line.trim())) {
    throw new Error(
      `${source.file}:${rowNumber} example ${exampleNumber} must contain exactly one context phrase and one translation`,
    );
  }
  return {
    contextPhrase: lines[0].trim(),
    contextTranslation: lines[1].trim(),
  };
}

const entries = [];

for (const source of sources) {
  const csv = await readFile(path.join(catalogDirectory, source.file), "utf8");
  const result = Papa.parse(csv, {
    header: true,
    skipEmptyLines: true,
  });
  if (result.errors.length > 0) {
    throw new Error(`${source.file}: ${result.errors[0].message}`);
  }
  if (result.data.length !== 1000) {
    throw new Error(`${source.file} contains ${result.data.length} rows; expected 1000`);
  }

  const termColumn = `${source.label} word / term`;
  const priorityCounts = new Map([[1, 0], [2, 0], [3, 0], [4, 0]]);
  const priorityOrders = new Map([[1, 0], [2, 0], [3, 0], [4, 0]]);
  const seenRanks = new Set();
  const seenTerms = new Set();

  for (const [index, row] of result.data.entries()) {
    const rowNumber = index + 2;
    const rank = Number(required(row, "rank", source, rowNumber));
    const priority = Number(required(row, "priority", source, rowNumber));
    const term = required(row, termColumn, source, rowNumber);
    const termLower = term.toLocaleLowerCase();

    if (!Number.isInteger(rank) || rank < 1 || rank > 1000 || seenRanks.has(rank)) {
      throw new Error(`${source.file}:${rowNumber} has an invalid or duplicate rank`);
    }
    if (!priorityCounts.has(priority)) {
      throw new Error(`${source.file}:${rowNumber} has an invalid priority`);
    }
    if (seenTerms.has(term)) {
      throw new Error(`${source.file}:${rowNumber} has a duplicate Term`);
    }

    seenRanks.add(rank);
    seenTerms.add(term);
    priorityCounts.set(priority, priorityCounts.get(priority) + 1);
    const priorityOrder = priorityOrders.get(priority) + 1;
    priorityOrders.set(priority, priorityOrder);
    entries.push({
      language: source.language,
      rank,
      priority,
      priorityOrder,
      term,
      termLower,
      meaning: required(row, "English meaning", source, rowNumber),
      examples: [1, 2, 3].map((exampleNumber) => {
        const column = exampleNumber === 1
          ? "Example in context"
          : `Example in context ${exampleNumber}`;
        return parseExample(
          required(row, column, source, rowNumber),
          source,
          rowNumber,
          exampleNumber,
        );
      }),
    });
  }

  for (const [priority, count] of priorityCounts) {
    if (count !== 250) {
      throw new Error(`${source.file} has ${count} Priority ${priority} rows; expected 250`);
    }
  }
}

await writeFile(
  outputPath,
  `${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`,
  "utf8",
);

console.log(`Wrote ${entries.length} Term Catalog Entries to ${outputPath}`);
