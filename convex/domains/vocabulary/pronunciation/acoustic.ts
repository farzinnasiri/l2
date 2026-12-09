import type {
  AudioSpan, PronunciationAssessment, PronunciationAssessor, PronunciationAudio, PronunciationPart, PronunciationRequest,
  PronunciationTip,
} from "./assessor";
import { analyzePhoneSpeech, hopSeconds, phoneVectorSize, type PhoneSpeech } from "./signal";
import { pronunciationWords, type Syllable } from "./syllables";

/**
 * L2's in-house pronunciation engine. It never needs a model or a provider: it compares the learner's take
 * with native readings of the same text, frame by frame, after normalizing away what differs between voices
 * (vocal tract length, microphone, level). How far the take is from the natives is judged against how far
 * the natives are from each other for this very text, so a word that natives say in many ways is scored
 * leniently and a tight one strictly. Italian and Spanish are split into syllables so the learner can hear
 * which one to work on; double consonants get their own check.
 */
export const ACOUSTIC_ENGINE = "acoustic-v2";

const D = phoneVectorSize;
const PAD = 0.04;

type Analyzed = PhoneSpeech;
type Alignment = {
  distance: number;
  /** Mean local cost for each frame of the first sequence. */
  cost: Float64Array;
  /** First and last frame of the second sequence matched to each frame of the first. */
  from: Int32Array;
  to: Int32Array;
};

function frameCost(a: Float32Array, i: number, b: Float32Array, j: number, levelA: number, levelB: number) {
  let sum = 0;
  const ai = i * D;
  const bj = j * D;
  for (let k = 0; k < D; k++) {
    const difference = a[ai + k] - b[bj + k];
    sum += difference * difference;
  }
  const quiet = levelA < -30 && levelB < -30 ? 0.4 : 1;
  return quiet * Math.sqrt(sum / D) + 0.25 * Math.min(1, Math.abs(levelA - levelB) / 30);
}

/** Dynamic time warping with a band around the diagonal; returns the path summarized per frame of `a`. */
function align(a: Analyzed, va: Float32Array, b: Analyzed, vb: Float32Array): Alignment {
  const rows = a.frames.length;
  const cols = b.frames.length;
  const steps = new Uint8Array(rows * cols);
  let previous = new Float64Array(cols + 1).fill(Infinity);
  let current = new Float64Array(cols + 1);
  previous[0] = 0;
  const band = Math.max(14, Math.ceil(Math.max(rows, cols) * 0.3));
  for (let row = 1; row <= rows; row++) {
    current.fill(Infinity);
    const expected = rows === 1 ? 1 : 1 + (row - 1) * (cols - 1) / (rows - 1);
    const levelA = a.frames[row - 1].level;
    for (let col = Math.max(1, Math.floor(expected - band)); col <= Math.min(cols, Math.ceil(expected + band)); col++) {
      const cost = frameCost(va, row - 1, vb, col - 1, levelA, b.frames[col - 1].level);
      const diagonal = previous[col - 1] + 2 * cost;
      const vertical = previous[col] + cost + 0.3;
      const horizontal = current[col - 1] + cost + 0.3;
      const best = Math.min(diagonal, vertical, horizontal);
      current[col] = best;
      steps[(row - 1) * cols + col - 1] = best === diagonal ? 1 : best === vertical ? 2 : 3;
    }
    [previous, current] = [current, previous];
  }
  const total = previous[cols];
  const sums = new Float64Array(rows);
  const counts = new Float64Array(rows);
  const from = new Int32Array(rows).fill(cols);
  const to = new Int32Array(rows);
  let row = rows - 1;
  let col = cols - 1;
  while (row >= 0 && col >= 0) {
    sums[row] += frameCost(va, row, vb, col, a.frames[row].level, b.frames[col].level);
    counts[row]++;
    from[row] = Math.min(from[row], col);
    to[row] = Math.max(to[row], col);
    const step = steps[row * cols + col];
    if (step === 0) break;
    if (step <= 2) row--;
    if (step !== 2) col--;
  }
  const cost = sums.map((sum, index) => counts[index] ? sum / counts[index] : 0);
  return { distance: Number.isFinite(total) ? total / (rows + cols) : Infinity, cost, from, to };
}

/** Aligns `b` to `a` in every vocal-tract warp of `b` and keeps the closest: a different voice isn't a different sound. */
function alignBestWarp(a: Analyzed, b: Analyzed) {
  let best: Alignment & { warp: number } | null = null;
  b.variants.forEach((variant, warp) => {
    const alignment = align(a, a.variants[0], b, variant);
    if (!best || alignment.distance < best.distance) best = { ...alignment, warp };
  });
  return best!;
}

function alignWarp(a: Analyzed, b: Analyzed, warp: number) {
  return align(a, a.variants[0], b, b.variants[warp]);
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Turns "how much further from the natives than they are from each other" into 0-100. A ratio of 1 is a take
 * as close as another native voice; the curve was fitted on native voices, swapped words and real learner takes
 * (scripts/pronunciation-eval).
 */
export function scoreFromRatio(ratio: number) {
  if (!Number.isFinite(ratio)) return 0;
  const score = 100 / (1 + Math.exp((ratio - RATIO_AT_50) / RATIO_SPREAD));
  return Math.round(Math.max(0, Math.min(100, score * SCORE_STRETCH)));
}
let RATIO_AT_50 = 1.45;
let RATIO_SPREAD = 0.143;
let SCORE_STRETCH = 1.03;
/** For the evaluation script only. */
export function setCalibration(at50: number, spread: number, stretch: number) {
  RATIO_AT_50 = at50;
  RATIO_SPREAD = spread;
  SCORE_STRETCH = stretch;
}

/** Native spread to assume when the other readings couldn't be loaded. Typical of the evaluation corpus. */
const FALLBACK_NATIVE_DISTANCE = 0.75;
/** A take with a consonant at the wrong length can be clear, but not native-like. */
const MISSED_LENGTH_CEILING = 78;
const FLAGGED_PART_CEILING = 65;

function smoothedLevels(speech: Analyzed) {
  const levels = speech.frames.map(frame => frame.level);
  return levels.map((_, index) => {
    const window = levels.slice(Math.max(0, index - 2), index + 3);
    return window.reduce((sum, value) => sum + value, 0) / window.length;
  });
}

/** Frames of the vowel peaks of the reference, one per syllable, or null when they can't be told apart. */
function syllableNuclei(speech: Analyzed, count: number) {
  const envelope = smoothedLevels(speech);
  const candidates: number[] = [];
  for (let index = 0; index < envelope.length; index++) {
    const frame = speech.frames[index];
    if (envelope[index] < -20 || frame.pitch === null && envelope[index] < -12) continue;
    const window = envelope.slice(Math.max(0, index - 4), index + 5);
    if (envelope[index] >= Math.max(...window)) candidates.push(index);
  }
  // Loudest first; a peak only counts as a new vowel if the level dips between it and every vowel already found.
  const separated = (a: number, b: number) => {
    const dip = Math.min(...envelope.slice(Math.min(a, b), Math.max(a, b) + 1));
    return Math.abs(a - b) >= 5 && Math.min(envelope[a], envelope[b]) - dip >= 1.5;
  };
  const chosen: number[] = [];
  for (const index of candidates.toSorted((a, b) => envelope[b] - envelope[a])) {
    if (chosen.every(other => separated(other, index))) chosen.push(index);
    if (chosen.length === count) break;
  }
  if (chosen.length !== count) return null;
  return { peaks: chosen.sort((a, b) => a - b), envelope };
}

type Segment = { text: string; from: number; to: number; frames: [number, number]; syllable?: Syllable; word: number };

function segments(text: string, language: PronunciationRequest["language"], reference: Analyzed): Segment[] {
  const words = pronunciationWords(text, language);
  const syllables = words.flatMap((word, index) => word.syllables.map(syllable => ({ syllable, word: index })));
  const last = reference.frames.length - 1;
  const whole: Segment[] = [{ text, from: 0, to: text.length, frames: [0, last], word: 0 }];
  if (syllables.length < 2) return whole;
  const nuclei = syllableNuclei(reference, syllables.length);
  if (!nuclei) return whole;
  const { peaks, envelope } = nuclei;
  const bounds = peaks.slice(1).map((peak, index) => {
    const start = peaks[index];
    let low = start;
    for (let frame = start; frame <= peak; frame++) if (envelope[frame] < envelope[low]) low = frame;
    return low;
  });
  return syllables.map(({ syllable, word }, index) => ({
    text: text.slice(syllable.from, syllable.to),
    from: syllable.from,
    to: syllable.to,
    frames: [index === 0 ? 0 : bounds[index - 1], index === syllables.length - 1 ? last : bounds[index] - 1],
    syllable,
    word,
  }));
}

function span(speech: Analyzed, first: number, last: number): AudioSpan {
  return {
    start: Math.max(0, speech.start + first * hopSeconds - PAD),
    end: Math.min(speech.end, speech.start + (last + 1) * hopSeconds + PAD),
  };
}

function partCost(alignment: Alignment, [first, last]: [number, number]) {
  let sum = 0;
  for (let frame = first; frame <= last; frame++) sum += alignment.cost[frame];
  return sum / (last - first + 1);
}

/** The consonant between two vowel peaks of the reference: the frames around the dip, well below both vowels. */
function consonantRegion(envelope: number[], left: number, right: number): [number, number] | null {
  let dip = left;
  for (let frame = left; frame <= right; frame++) if (envelope[frame] < envelope[dip]) dip = frame;
  const top = Math.min(envelope[left], envelope[right]);
  if (top - envelope[dip] < 1.5) return null;
  const line = envelope[dip] + 0.4 * (top - envelope[dip]);
  let first = dip;
  let last = dip;
  while (first > left + 1 && envelope[first - 1] < line) first--;
  while (last < right - 1 && envelope[last + 1] < line) last++;
  return [first, last];
}

/** How much longer than the rest of the reading a stretch of the reference was held, as a log ratio. */
function localTempo(alignment: Alignment, [first, last]: [number, number], referenceFrames: number, otherFrames: number) {
  const held = alignment.to[last] - alignment.from[first] + 1;
  return Math.log(held / (last - first + 1) / (otherFrames / referenceFrames));
}

type Timing = { part: number; double: boolean; deviation: number; spread: number };

/**
 * For each consonant between two syllables of a word, how much longer (+) or shorter (-) the take held it than
 * the natives did, relative to the take's own pace. Italian double consonants are held about twice as long.
 */
function consonantTimings(text: string, parts: Segment[], reference: Analyzed, peaks: number[], take: Analyzed,
  toTake: Alignment, natives: { speech: Analyzed; alignment: Alignment }[]): Timing[] {
  const envelope = smoothedLevels(reference);
  const timings: Timing[] = [];
  for (let index = 0; index + 1 < parts.length; index++) {
    if (parts[index].word !== parts[index + 1].word) continue;
    const region = consonantRegion(envelope, peaks[index], peaks[index + 1]);
    if (!region) continue;
    const before = text[parts[index].to - 1]?.toLowerCase() ?? "";
    const after = text[parts[index + 1].from]?.toLowerCase() ?? "";
    const double = before === after && !/[aeiouàèéìòóù]/.test(before) || before === "c" && after === "q";
    const nativeTempos = [0, ...natives.map(({ speech, alignment }) =>
      localTempo(alignment, region, reference.frames.length, speech.frames.length))];
    const center = mean(nativeTempos);
    const spread = Math.sqrt(mean(nativeTempos.map(value => (value - center) ** 2)));
    timings.push({
      part: index,
      double,
      deviation: localTempo(toTake, region, reference.frames.length, take.frames.length) - center,
      spread,
    });
  }
  return timings;
}

function consonantTip(timings: Timing[]): PronunciationTip | null {
  let worst: { tip: PronunciationTip; margin: number } | null = null;
  for (const { part, double, deviation, spread } of timings) {
    const margin = Math.abs(deviation) - Math.max(LENGTH_TOLERANCE, 1.5 * spread);
    if (margin <= 0 || worst && margin < worst.margin) continue;
    if (double && deviation < 0) worst = { tip: { kind: "longer_consonant", part }, margin };
    if (!double && deviation > 0) worst = { tip: { kind: "shorter_consonant", part: part + 1 }, margin };
  }
  return worst?.tip ?? null;
}
/** A consonant held this much shorter or longer than natives (log ratio; 0.4 is about 1.5x) is worth a tip. */
const LENGTH_TOLERANCE = 0.45;

type AcousticInput = {
  text: string;
  language: PronunciationRequest["language"];
  reference: PronunciationAudio;
  others: PronunciationAudio[];
  attempt: PronunciationAudio;
};

export function assessAcoustic(input: AcousticInput): PronunciationAssessment {
  return measureAcoustic(input).assessment;
}

/** The assessment with the raw distance ratios behind its scores, for calibration. */
export function measureAcoustic({ text, language, reference, others, attempt }: AcousticInput): {
  assessment: PronunciationAssessment;
  ratio?: number;
  partRatios?: number[];
  timings?: Timing[];
} {
  const primary = analyzePhoneSpeech(reference.samples, reference.sampleRate, false);
  if (typeof primary === "string") return { assessment: { status: "retry", issue: "reference" } };
  const take = analyzePhoneSpeech(attempt.samples, attempt.sampleRate, true);
  if (typeof take === "string") return { assessment: { status: "retry", issue: take } };
  const natives = others.map(audio => analyzePhoneSpeech(audio.samples, audio.sampleRate, false))
    .filter((speech): speech is Analyzed => typeof speech !== "string");

  const toTake = alignBestWarp(primary, take);
  const takeDistances = [toTake.distance, ...natives.map(native => alignWarp(native, take, toTake.warp).distance)];
  const nativeAlignments = natives.map(native => alignBestWarp(primary, native));
  const nativeDistances = [
    ...nativeAlignments.map(alignment => alignment.distance),
    ...natives.slice(1).map(native => alignBestWarp(natives[0], native).distance),
  ];
  const nativeSpread = nativeDistances.length ? Math.max(mean(nativeDistances), 0.25) : FALLBACK_NATIVE_DISTANCE;
  const ratio = mean(takeDistances) / nativeSpread;
  const pieces = segments(text, language, primary);
  const nuclei = pieces.length > 1 ? syllableNuclei(primary, pieces.length) : null;
  const withNatives = natives.map((speech, index) => ({ speech, alignment: nativeAlignments[index] }));
  const timings = nuclei ? consonantTimings(text, pieces, primary, nuclei.peaks, take, toTake, withNatives) : [];

  // A consonant held at the wrong length changes the word in Italian (pala, palla), even when every sound is right.
  const lengthTip = language === "it" ? consonantTip(timings) : null;
  // Stress isn't judged: loudness alone points at the wrong syllable too often, and a wrong tip teaches the wrong thing.
  const ceiling = lengthTip ? MISSED_LENGTH_CEILING : 100;
  const score = Math.min(ceiling, scoreFromRatio(ratio));

  const nativeFrameCost = (piece: Segment) => nativeAlignments.length
    ? mean(nativeAlignments.map(alignment => partCost(alignment, piece.frames)))
    : FALLBACK_NATIVE_DISTANCE;
  const partRatios = pieces.map(piece => partCost(toTake, piece.frames) / Math.max(nativeFrameCost(piece), 0.2));
  const flagged = lengthTip?.part ?? null;
  const parts: PronunciationPart[] = pieces.map((piece, index) => {
    const [first, last] = piece.frames;
    const partScore = pieces.length === 1 ? score : scoreFromRatio(partRatios[index]);
    return {
      text: piece.text,
      from: piece.from,
      to: piece.to,
      score: index === flagged ? Math.min(partScore, FLAGGED_PART_CEILING) : partScore,
      reference: span(primary, first, last),
      attempt: span(take, toTake.from[first], toTake.to[last]),
    };
  });

  let focus: number | null = flagged;
  if (focus === null && parts.length > 1) {
    const scores = parts.map(part => part.score ?? 100);
    const lowest = scores.indexOf(Math.min(...scores));
    const rest = scores.filter((_, index) => index !== lowest);
    if (scores[lowest] < 80 && (scores[lowest] <= mean(rest) - 12 || scores[lowest] < 55)) focus = lowest;
  }

  let tip: PronunciationTip | null = lengthTip ?? (focus !== null ? { kind: "sound", part: focus } : null);
  if (!tip) {
    const nativeLength = mean([primary, ...natives].map(speech => speech.end - speech.start));
    const takeLength = take.end - take.start;
    if (takeLength > nativeLength * 2.3 || takeLength < nativeLength * 0.45) tip = { kind: "pace", part: null };
  }

  return { assessment: { status: "assessed", score, parts, focus, tip, engine: ACOUSTIC_ENGINE }, ratio, partRatios, timings };
}

export const acousticAssessor: PronunciationAssessor = {
  engine: ACOUSTIC_ENGINE,
  async assess(request) {
    const others = await request.otherReferences().catch(() => []);
    return assessAcoustic({ ...request, others });
  },
};
