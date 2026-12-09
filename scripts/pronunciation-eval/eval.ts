/**
 * Offline evaluation of the acoustic pronunciation engine. No network, no cost.
 * Natives: one macOS voice is the reference, two more are "other natives", the rest are takes.
 * Wrong words: a take of the minimal-pair partner (palla for pala). Degraded: noise, low gain, long silence.
 * Real: the owner's takes against L2's TTS reference.
 *   scripts/pronunciation-eval/run.sh [--at50=1.9 --spread=0.22 --stretch=1.06] [--fit]
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { measureAcoustic, scoreFromRatio, setCalibration } from "../../convex/domains/vocabulary/pronunciation/acoustic";
import type { PronunciationAudio } from "../../convex/domains/vocabulary/pronunciation/assessor";

const root = join(import.meta.dirname ?? ".", "..", "corpus");
const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, "").split("=")).map(([k, v]) => [k, v ?? "1"]));
if (args.at50) setCalibration(Number(args.at50), Number(args.spread ?? 0.22), Number(args.stretch ?? 1.06));

const voices = readdirSync(root).filter(name => name !== "real").sort();
const pairs: [string, string][] = [
  ["pala", "palla"], ["caro", "carro"], ["nono", "nonno"], ["sete", "sette"], ["fato", "fatto"], ["pena", "penna"],
  ["casa", "cassa"], ["cane", "pane"], ["gnocchi", "occhi"], ["specchio", "speccio"],
];
const words = ["pala", "palla", "caro", "carro", "nono", "nonno", "sete", "sette", "fato", "fatto", "pena", "penna", "casa",
  "cassa", "cane", "pane", "gnocchi", "occhi", "specchio", "speccio", "per-favore", "buongiorno", "mi-chiamo-Luca",
  "quanto-costa", "grazie", "ciao"];

function load(path: string, sampleRate: number): PronunciationAudio {
  const bytes = readFileSync(path);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples = Float32Array.from({ length: bytes.byteLength >> 1 }, (_, i) => view.getInt16(i * 2, true) / 32768);
  return { samples, sampleRate };
}
const audio = (voice: string, word: string, rate: 16 | 24) => voice.startsWith("G-")
  ? load(join(root, voice, `${word}.24k.pcm`), 24000)
  : load(join(root, voice, `${word}.${rate}k.pcm`), rate * 1000);
function degrade(take: PronunciationAudio, kind: string): PronunciationAudio {
  const s = take.samples;
  let seed = 7;
  const noise = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 2;
  if (kind === "noise") {
    const rms = Math.sqrt(s.reduce((sum, v) => sum + v * v, 0) / s.length);
    return { ...take, samples: s.map(v => v + noise() * rms * 0.1 * 1.7) }; // ~20 dB SNR
  }
  if (kind === "quiet") return { ...take, samples: s.map(v => v * 0.15) };
  const pad = new Float32Array(take.sampleRate * 0.9);
  const padded = new Float32Array(pad.length * 2 + s.length);
  for (let i = 0; i < padded.length; i++) padded[i] = noise() * 0.002;
  padded.set(s, pad.length);
  return { ...take, samples: padded };
}

type Row = { group: string; word: string; take: string; ref: string; ratio: number; score: number; partRatios: number[]; worst: number; timing: number; timings: { double: boolean; deviation: number; spread: number }[]; tip: string; focus: number | null; parts: string; ms: number };
const rows: Row[] = [];
const retries: Record<string, number> = {};

let currentRef = "";
function run(group: string, word: string, takeName: string, reference: PronunciationAudio, others: PronunciationAudio[], attempt: PronunciationAudio) {
  const started = performance.now();
  const result = measureAcoustic({ text: word.replace(/-/g, " "), language: "it", reference, others, attempt });
  const ms = performance.now() - started;
  const a = result.assessment;
  if (a.status === "retry") { retries[`${group}:${a.issue}`] = (retries[`${group}:${a.issue}`] ?? 0) + 1; return; }
  rows.push({ group, word, take: takeName, ref: currentRef, ratio: result.ratio!, score: a.score, partRatios: result.partRatios ?? [], worst: Math.max(...(result.partRatios ?? [result.ratio!])),
    timings: result.timings ?? [],
    timing: Math.max(0, ...(result.timings ?? []).map(t => Math.abs(t.deviation))), tip: a.tip ? `${a.tip.kind}@${a.tip.part}` : "-",
    focus: a.focus, parts: a.parts.map(p => p.text).join("·"), ms });
}

const gemini = ["G-Kore", "G-Charon", "G-Aoede", "G-Puck"];
const geminate = (word: string) => /([bcdfglmnprstvz])\1/.test(word);
const otherWord: Record<string, string> = { pala: "pena", caro: "cane", nono: "casa", sete: "fato", grazie: "ciao", buongiorno: "per-favore" };
// Every Gemini voice in turn is the take; of the other three, each in turn is the reference and the rest are the other natives.
for (const word of words) for (const take of gemini) {
  const natives = gemini.filter(v => v !== take);
  for (const ref of natives) {
    currentRef = ref;
    const reference = audio(ref, word, 24);
    const othersAudio = natives.filter(v => v !== ref).map(v => audio(v, word, 24));
    run("native", word, take, reference, othersAudio, audio(take, word, 16));
    if (ref === natives[0] && !args.quick) {
      for (const kind of ["noise", "quiet", "silence"]) run(`degraded-${kind}`, word, take, reference, othersAudio, degrade(audio(take, word, 16), kind));
      run("native-no-others", word, take, reference, [], audio(take, word, 16));
      for (const mac of voices.filter(v => !v.startsWith("G-") && (v === "Alice" || !geminate(word)))) run("native-mac", word, mac, reference, othersAudio, audio(mac, word, 16));
    }
    const pair = pairs.find(p => p.includes(word));
    if (pair) {
      const said = pair[0] === word ? pair[1] : pair[0];
      run(geminate(word) !== geminate(said) && !word.startsWith("spec") ? "wrong-geminate" : "wrong-sound", word, `${take}:${said}`, reference, othersAudio, audio(take, said, 16));
    }
    if (otherWord[word]) run("wrong-word", word, `${take}:${otherWord[word]}`, reference, othersAudio, audio(take, otherWord[word], 16));
  }
}
const realDir = join(root, "real");
if (existsSync(realDir)) for (const file of readdirSync(realDir).filter(f => f.endsWith(".ref.16k.pcm"))) {
  const word = file.replace(".ref.16k.pcm", "");
  const reference = load(join(realDir, file), 16000);
  const attempt = load(join(realDir, `${word}.take.16k.pcm`), 16000);
  const othersFromCorpus = existsSync(join(root, "G-Charon", `${word}.24k.pcm`)) ? [audio("G-Charon", word, 24), audio("G-Aoede", word, 24)] : [];
  run("real", word, "owner", reference, othersFromCorpus, attempt);
  run("real-no-others", word, "owner", reference, [], attempt);
}

const median = (v: number[]) => { const s = v.toSorted((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const pct = (v: number[], q: number) => { const s = v.toSorted((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
const by = (group: string) => rows.filter(r => r.group === group);

function report() {

  const groups = [...new Set(rows.map(r => r.group))];
  console.log("group                 n   ratio p10/p50/p90       score p10/p50/p90");
  for (const g of groups) {
    const rs = by(g);
    const ratios = rs.map(r => r.ratio);
    const scores = rs.map(r => r.score);
    console.log(`${g.padEnd(20)} ${String(rs.length).padStart(3)}   ${[0.1, 0.5, 0.9].map(q => pct(ratios, q).toFixed(2)).join(" / ").padEnd(20)}  ${[0.1, 0.5, 0.9].map(q => pct(scores, q)).join(" / ")}`);
  }
  // Does the right word beat the wrong one, for the same take voice and reference?
  for (const group of ["wrong-geminate", "wrong-sound", "wrong-word"]) {
    const wrong = by(group);
    const wins = wrong.filter(w => {
      const right = rows.find(r => r.group === "native" && r.word === w.word && r.take === w.take.split(":")[0] && r.ref === w.ref);
      return right && right.ratio < w.ratio;
    }).length;
    console.log(`${group}: right word closer ${wins}/${wrong.length}`);
  }
  const gem = by("wrong-geminate");
  const tipped = gem.filter(w => geminate(w.word) ? w.tip.startsWith("longer") : w.tip.startsWith("shorter"));
  const focused = gem.filter(w => w.focus !== null);
  console.log(`geminate swaps with the right consonant tip: ${tipped.length}/${gem.length}; with any focus: ${focused.length}`);
  const tips: Record<string, number> = {};
  for (const r of by("native")) tips[r.tip.split("@")[0]] = (tips[r.tip.split("@")[0]] ?? 0) + 1;
  console.log("tips on native takes:", JSON.stringify(tips));
  console.log("syllables found:", [...new Set(by("native").map(r => `${r.word}=${r.parts}`))].filter(p => p.includes("·")).length, "of", words.length, "words split; examples:",
    [...new Set(by("native").map(r => r.parts))].slice(0, 8).join(" "));
  const auc = (good: number[], bad: number[]) => {
    let wins = 0;
    for (const g of good) for (const b of bad) wins += b > g ? 1 : b === g ? 0.5 : 0;
    return (wins / (good.length * bad.length)).toFixed(2);
  };
  const goodRows = rows.filter(r => r.group === "native" || r.group === "native-mac");
  for (const feature of ["ratio", "worst", "timing"] as const) {
    console.log(`${feature.padEnd(7)} p50 by group: ${[...new Set(rows.map(r => r.group))].map(g => `${g} ${median(by(g).map(r => r[feature])).toFixed(2)}`).join(", ")}`);
    console.log(`        AUC good vs: ${["wrong-geminate", "wrong-sound", "wrong-word", "real"].map(g => `${g} ${auc(goodRows.map(r => r[feature]), by(g).map(r => r[feature]))}`).join(", ")}`);
  }
  console.log("retries:", JSON.stringify(retries));
  console.log(`ms per assessment p50 ${median(rows.map(r => r.ms)).toFixed(0)}, p90 ${pct(rows.map(r => r.ms), 0.9).toFixed(0)}`);
  for (const r of rows.filter(r => r.group.startsWith("real"))) console.log(`${r.group} ${r.word}: ratio ${r.ratio.toFixed(2)} score ${r.score} parts ${r.parts} partRatios ${r.partRatios.map(x => x.toFixed(2)).join(",")} tip ${r.tip} focus ${r.focus}`);
}
report();

if (args.fit) {
  // Pick the curve: natives' median at ~88, swapped words' median at ~50 or below, the owner's takes kept fair.
  const native = by("native").map(r => r.ratio);
  const wrong = rows.filter(r => r.group.startsWith("wrong")).map(r => r.ratio);
  let best: { at50: number; spread: number; loss: number } | null = null;
  for (let at50 = 1.2; at50 <= 3.5; at50 += 0.02) for (let spread = 0.08; spread <= 0.8; spread += 0.01) {
    setCalibration(at50, spread, 1.06);
    const n = median(native.map(scoreFromRatio));
    const n10 = pct(native.map(scoreFromRatio), 0.1);
    const w = median(wrong.map(scoreFromRatio));
    const loss = (n - 88) ** 2 + Math.max(0, 70 - n10) ** 2 + Math.max(0, w - 50) ** 2 * 2;
    if (!best || loss < best.loss) best = { at50, spread, loss };
  }
  console.log("fit:", JSON.stringify(best));
  setCalibration(best!.at50, best!.spread, 1.06);
  report();
}
if (args.pairs) {
  for (const g of ["wrong-word", "wrong-sound", "wrong-geminate"]) {
    const keys = [...new Set(by(g).map(r => `${r.word}<-${r.take.split(":")[1]}`))];
    console.log(g, keys.map(k => { const rs = by(g).filter(r => `${r.word}<-${r.take.split(":")[1]}` === k); const nat = by("native").filter(r => r.word === rs[0].word);
      return `${k} ${median(rs.map(r => r.ratio)).toFixed(2)} (native ${median(nat.map(r => r.ratio)).toFixed(2)})`; }).join("; "));
  }
}

if (args.tolerance) {
  const fires = (r: Row, tol: number, k: number, want?: "longer" | "shorter") => r.timings.some(t => Math.abs(t.deviation) > Math.max(tol, k * t.spread)
    && (t.double ? t.deviation < 0 : t.deviation > 0) && (!want || (want === "longer") === t.double));
  for (const tol of [0.2, 0.25, 0.3, 0.35, 0.4]) for (const k of [0, 1, 1.5, 2]) {
    const gem = by("wrong-geminate");
    const tp = gem.filter(r => fires(r, tol, k, geminate(r.word) ? "longer" : "shorter")).length;
    const fp = rows.filter(r => r.group === "native" || r.group === "native-mac").filter(r => fires(r, tol, k)).length;
    const n = rows.filter(r => r.group === "native" || r.group === "native-mac").length;
    console.log(`tol ${tol} k ${k}: caught ${tp}/${gem.length}, natives flagged ${fp}/${n}`);
  }
}
if (args.misses) {
  const gem = by("wrong-geminate");
  const none = gem.filter(r => !r.timings.length);
  console.log(`no consonant measured: ${none.length}/${gem.length}`, [...new Set(none.map(r => `${r.word}(${r.ref})`))].join(" "));
  const measured = gem.filter(r => r.timings.length);
  console.log("measured deviations (want - for double, + for single):", measured.map(r => `${r.word}<-${r.take.split(":")[1]}:${r.timings.map(t => t.deviation.toFixed(2)).join("/")}`).slice(0, 60).join(" "));
  const nat = by("native").filter(r => geminate(r.word));
  console.log("gemini natives on double words:", nat.map(r => r.timings.map(t => t.deviation.toFixed(2)).join("/")).slice(0, 40).join(" "));
}
