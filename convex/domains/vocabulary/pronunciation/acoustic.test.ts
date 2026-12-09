import { describe, expect, it } from "vitest";
import { PRONUNCIATION_SAMPLE_RATE as rate } from "../../../../shared/audio/pronunciation";
import { api } from "../../../_generated/api";
import { createEverydayJourneyFixture } from "../everyday_journey.fixture";
import { assessAcoustic } from "./acoustic";
import { pronunciationWords } from "./syllables";

// Formant-synthesized vowels stand in for a voice: [F1, F2, F3] for a, i, o.
const vowels = [[720, 1250, 2450], [300, 2250, 3000], [400, 900, 2450]];
type Syllable = { vowel: number; seconds: number; pitch: number; gap?: number };

function voice(syllables: Syllable[], { gain = 0.18, tract = 1, pace = 1, silence = 0.15 } = {}) {
  const waveform: number[] = Array.from({ length: Math.round(silence * rate) }, () => 0);
  for (const { vowel, seconds: base, pitch, gap = 0.05 } of syllables) {
    const seconds = base * pace;
    let phase = 0;
    for (let frame = 0; frame < Math.round(seconds * rate); frame++) {
      const time = frame / rate;
      phase += pitch * 2 * Math.PI / rate;
      const fade = Math.min(1, time / 0.018, (seconds - time) / 0.025);
      let value = 0;
      for (let harmonic = 1; harmonic * pitch < 5200; harmonic++) {
        const resonances = vowels[vowel].reduce((sum, center, index) =>
          sum + Math.exp(-0.5 * ((pitch * harmonic - center * tract) / (75 + 40 * index)) ** 2), 0);
        value += Math.sin(phase * harmonic) * (0.18 + resonances) / Math.sqrt(harmonic);
      }
      waveform.push(value * fade * gain);
    }
    for (let frame = 0; frame < Math.round(gap * pace * rate); frame++) waveform.push(0);
  }
  return { samples: Float32Array.from([...waveform, ...Array.from({ length: 2400 }, () => 0)]), sampleRate: rate };
}

const target = [{ vowel: 0, seconds: 0.16, pitch: 165 }, { vowel: 1, seconds: 0.2, pitch: 160 }, { vowel: 2, seconds: 0.17, pitch: 145 }];
const others = [voice(target, { tract: 1.06, pace: 1.1 }), voice(target, { tract: 0.95, pace: 0.92 })];

function assessed(attempt: ReturnType<typeof voice>) {
  const result = assessAcoustic({ text: "a i o", language: "it", reference: voice(target), others, attempt });
  if (result.status !== "assessed") throw new Error(`Not assessed: ${result.issue}`);
  return result;
}

describe("pronunciation syllables", () => {
  const split = (text: string, language: "it" | "es" = "it") =>
    pronunciationWords(text, language).map(word => word.syllables.map(({ from, to }) => text.slice(from, to)).join("·"));

  it("splits Italian double consonants and keeps digraphs together", () => {
    expect(split("palla")).toEqual(["pal·la"]);
    expect(split("gnocchi")).toEqual(["gnoc·chi"]);
    expect(split("per favore")).toEqual(["per", "fa·vo·re"]);
    expect(split("specchio")).toEqual(["spec·chio"]);
  });

  it("splits Spanish words", () => {
    expect(split("mañana", "es")).toEqual(["ma·ña·na"]);
  });
});

describe("acoustic pronunciation engine", () => {
  it("scores the same sounds high across a different voice, pace and microphone gain", () => {
    const result = assessed(voice(target, { tract: 0.9, pace: 1.25, gain: 0.08 }));
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.engine).toBe("acoustic-v2");
  });

  it("scores different sounds below the same ones", () => {
    const same = assessed(voice(target, { tract: 1.04 }));
    const different = assessed(voice([{ vowel: 2, seconds: 0.16, pitch: 165 }, { vowel: 0, seconds: 0.2, pitch: 160 }, { vowel: 1, seconds: 0.17, pitch: 145 }]));
    expect(different.score).toBeLessThan(same.score - 10);
  });

  it("gives every part a place in both recordings for paired replay", () => {
    const result = assessed(voice(target, { pace: 1.2 }));
    for (const part of result.parts) {
      expect(part.reference && part.reference.end > part.reference.start).toBe(true);
      expect(part.attempt && part.attempt.end > part.attempt.start).toBe(true);
    }
  });

  it("still scores when the other native readings are missing", () => {
    const result = assessAcoustic({ text: "a i o", language: "it", reference: voice(target), others: [], attempt: voice(target, { tract: 1.05 }) });
    expect(result.status).toBe("assessed");
  });

  it("asks for a usable take instead of scoring quiet or clipped speech", () => {
    const quiet = voice(target, { gain: 0.0007 });
    const loud = voice(target, { gain: 2 });
    const clipped = { ...loud, samples: loud.samples.map(sample => Math.max(-1, Math.min(1, sample))) };
    const check = (attempt: ReturnType<typeof voice>) => assessAcoustic({ text: "a i o", language: "it", reference: voice(target), others, attempt });
    expect(check(quiet)).toEqual({ status: "retry", issue: "too_quiet" });
    expect(check(clipped)).toEqual({ status: "retry", issue: "clipped" });
  });

  it("assesses a take only for the owner of the Learning Profile", async () => {
    const { t, learner, learningProfileId } = await createEverydayJourneyFixture();
    const pcm = (samples: Float32Array) => Int16Array.from(samples, value => Math.round(value * 32767)).buffer;
    const reference = voice(target);
    const args = { learningProfileId, text: "ciao", voiceId: "female-1", reference: pcm(reference.samples), attempt: pcm(voice(target, { tract: 1.05 }).samples) };
    const operation = api.domains.vocabulary.pronunciation_interface.assess;
    await expect(t.withIdentity({ subject: "other-learner" }).action(operation, args)).rejects.toThrow(/User profile not found|Complete this language setup first/);
    await expect(learner.action(operation, args)).resolves.toMatchObject({ status: expect.stringMatching(/assessed|retry/) });
  });
});
