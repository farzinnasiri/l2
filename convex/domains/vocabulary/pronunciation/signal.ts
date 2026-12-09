import { MAX_PRONUNCIATION_SECONDS, PRONUNCIATION_SAMPLE_RATE } from "../../../../shared/audio/pronunciation";

const sampleRate = PRONUNCIATION_SAMPLE_RATE;
export const hopSeconds = 0.01;
const hop = sampleRate * hopSeconds;
const frameLength = 400;
const fftSize = 512;
const hann = Float64Array.from({ length: frameLength }, (_, index) => 0.5 - 0.5 * Math.cos(2 * Math.PI * index / (frameLength - 1)));
const mel = (hertz: number) => 2595 * Math.log10(1 + hertz / 700);
const reversedBins = Uint16Array.from({ length: fftSize }, (_, index) => {
  let reversed = 0;
  for (let bits = fftSize; bits > 1; bits >>= 1, index >>= 1) reversed = reversed * 2 + (index & 1);
  return reversed;
});
const fftCosine = Float64Array.from({ length: fftSize / 2 }, (_, index) => Math.cos(-2 * Math.PI * index / fftSize));
const fftSine = Float64Array.from({ length: fftSize / 2 }, (_, index) => Math.sin(-2 * Math.PI * index / fftSize));

export type AudioIssue = "too_short" | "too_long" | "too_quiet" | "clipped" | "unclear";

export function quantile(values: number[], fraction: number) {
  const ordered = values.toSorted((a, b) => a - b);
  return ordered[Math.round((ordered.length - 1) * fraction)];
}

/** 16-bit little-endian mono PCM as samples in -1..1, at the rate it was recorded. */
export function decodePcm(pcm: ArrayBuffer) {
  const view = new DataView(pcm);
  return Float32Array.from({ length: pcm.byteLength >> 1 }, (_, index) => view.getInt16(index * 2, true) / 32768);
}

export function resample(source: Float32Array, rate: number) {
  if (rate === sampleRate) return source;
  const ratio = rate / sampleRate;
  const cutoff = Math.min(1, 0.92 / ratio);
  return Float32Array.from({ length: Math.floor(source.length / ratio) }, (_, index) => {
    const center = index * ratio;
    let value = 0;
    let weightSum = 0;
    for (let input = Math.max(0, Math.ceil(center - 12)); input <= Math.min(source.length - 1, center + 12); input++) {
      const offset = input - center;
      const angle = Math.PI * cutoff * offset;
      const weight = (angle === 0 ? 1 : Math.sin(angle) / angle) * (0.5 + 0.5 * Math.cos(Math.PI * offset / 12));
      value += source[input] * weight;
      weightSum += weight;
    }
    return value / weightSum;
  });
}

function spectrum(samples: Float32Array, center: number) {
  const real = new Float64Array(fftSize);
  const imag = new Float64Array(fftSize);
  for (let index = 0; index < frameLength; index++) {
    const offset = center + index - frameLength / 2;
    real[reversedBins[index]] = ((samples[offset] ?? 0) - 0.96 * (samples[offset - 1] ?? 0)) * hann[index];
  }
  for (let size = 2; size <= fftSize; size *= 2) {
    const half = size / 2;
    for (let start = 0; start < fftSize; start += size) {
      for (let index = 0; index < half; index++) {
        const left = start + index;
        const right = left + half;
        const angle = index * fftSize / size;
        const re = real[right] * fftCosine[angle] - imag[right] * fftSine[angle];
        const im = real[right] * fftSine[angle] + imag[right] * fftCosine[angle];
        real[right] = real[left] - re;
        imag[right] = imag[left] - im;
        real[left] += re;
        imag[left] += im;
      }
    }
  }
  return Float64Array.from({ length: fftSize / 2 + 1 }, (_, bin) => real[bin] ** 2 + imag[bin] ** 2);
}

function yinPitch(samples: Float32Array, center: number) {
  const rate = sampleRate / 2;
  const minLag = Math.floor(rate / 500);
  const maxLag = Math.ceil(rate / 70);
  const window = 160;
  const start = center - window - maxLag;
  if (start < 0 || start + 2 * (window + maxLag) >= samples.length) return null;
  const difference = new Float64Array(maxLag + 1);
  let total = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;
    for (let index = 0; index < window; index++) {
      const offset = start + index * 2;
      sum += (samples[offset] - samples[offset + lag * 2]) ** 2;
    }
    total += sum;
    difference[lag] = total > 0 ? sum * lag / total : 1;
  }
  for (let lag = minLag; lag < maxLag; lag++) {
    if (difference[lag] >= 0.19) continue;
    while (lag < maxLag && difference[lag + 1] < difference[lag]) lag++;
    if (lag === maxLag) return null;
    const [left, middle, right] = difference.subarray(lag - 1, lag + 2);
    const curvature = left - 2 * middle + right;
    const adjustment = curvature > 0 ? (left - right) / (2 * curvature) : 0;
    return 12 * Math.log2(rate / (lag + adjustment));
  }
  return null;
}

function speechBounds(samples: Float32Array, learner: boolean, rejectStopClicks = false) {
  if (samples.length > sampleRate * MAX_PRONUNCIATION_SECONDS) return "too_long";
  if (samples.length < sampleRate * 0.09) return "too_short";
  const dc = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const levels = Array.from({ length: Math.ceil(samples.length / hop) }, (_, frame) => {
    const start = frame * hop;
    let energy = 0;
    for (let index = start; index < Math.min(start + hop, samples.length); index++) energy += (samples[index] - dc) ** 2;
    return Math.sqrt(energy / hop);
  });
  const strong = quantile(levels, 0.95);
  if (strong < 0.0025) return "too_quiet";
  const noise = quantile(levels, 0.15);
  const threshold = Math.max(0.001, strong * 0.04, Math.min(noise * 2.8, strong * 0.18));
  const active = levels.map((level, index) => level >= threshold && (levels[index - 1] >= threshold || levels[index + 1] >= threshold));
  if (rejectStopClicks) {
    for (let index = 0; index < active.length; index++) {
      if (!active[index]) continue;
      const start = index;
      while (active[index + 1]) index++;
      if (index - start >= 3) continue;
      const nearby = active.slice(Math.max(0, start - 9), start).filter(Boolean).length
        + active.slice(index + 1, index + 10).filter(Boolean).length;
      if (nearby < 4) active.fill(false, start, index + 1);
    }
  }
  const first = active.indexOf(true);
  const last = active.lastIndexOf(true);
  if (first < 0 || active.filter(Boolean).length < 7) return "too_short";
  const edgeThreshold = Math.max(threshold, strong * 0.10);
  const sustained = levels.map((level, index) => level >= edgeThreshold
    && levels.slice(Math.max(0, index - 2), index + 3).filter(neighbor => neighbor >= edgeThreshold).length >= 3);
  const firstSustained = sustained.indexOf(true);
  const lastSustained = sustained.lastIndexOf(true);
  const longWeakLeadIn = firstSustained - first >= 15;
  const longWeakTail = lastSustained >= 0 && last - lastSustained >= 15;
  const start = longWeakLeadIn ? firstSustained - 5 : Math.max(0, first - 2);
  const end = longWeakTail ? lastSustained + 7 : Math.min(levels.length, last + 3);
  const speechSamples = samples.subarray(start * hop, end * hop);
  if (learner && speechSamples.reduce((count, sample) => count + Number(Math.abs(sample) >= 0.995), 0) > speechSamples.length * 0.012) return "clipped";
  return { levels, strong, noise, threshold, start, end };
}

const tractWarps = [1, 0.94, 1.06, 0.88, 1.12];
// 200-7000 Hz keeps the fricatives and bursts that tell s from sc and p from c (a phone band cut at 3400 Hz lost them).
const phoneBandCount = 26;
const phoneLow = 200;
const phoneHigh = 7000;
const phoneEdges = Array.from({ length: phoneBandCount + 2 }, (_, index) =>
  mel(phoneLow) + index * (mel(phoneHigh) - mel(phoneLow)) / (phoneBandCount + 1),
);
const phoneFilters = tractWarps.map(warp => Array.from({ length: phoneBandCount }, (_, band) => {
  const [left, middle, right] = phoneEdges.slice(band, band + 3);
  const weights = Array.from({ length: fftSize / 2 + 1 }, (_, bin) => {
    const hertz = bin * sampleRate / fftSize;
    const weight = Math.max(0, Math.min(1, (hertz - phoneLow * 0.8) / (phoneLow * 0.27), (phoneHigh * 1.044 - hertz) / (phoneHigh * 0.038)));
    const frequency = mel(hertz * warp);
    return weight * Math.max(0, Math.min((frequency - left) / (middle - left), (right - frequency) / (right - middle)));
  });
  const start = weights.findIndex(weight => weight > 0);
  const supported = weights.slice(start, weights.findLastIndex(weight => weight > 0) + 1);
  const sum = supported.reduce((total, weight) => total + weight, 0);
  return { start, weights: supported.map(weight => weight / sum) };
}));
const variancePriors = [2.4, 1.8, 1.3, 0.9, 0.64, 0.48, 0.38, 0.3, 0.24, 0.20];
const phoneCosine = variancePriors.map((_, coefficient) =>
  Array.from({ length: phoneBandCount }, (_, band) =>
    Math.cos(Math.PI * (coefficient + 1) * (band + 0.5) / phoneBandCount) * Math.sqrt(2 / phoneBandCount),
  ),
);

export type PhoneFrame = { level: number; pitch: number | null };
export type PhoneSpeech = {
  frames: PhoneFrame[];
  variants: Float32Array[];
  start: number;
  end: number;
};

export const phoneVectorSize = variancePriors.length * 2;

function phoneCepstrum(power: Float64Array, filters: typeof phoneFilters[number]) {
  const bands = filters.map(({ start, weights }) => {
    let energy = 0;
    for (let offset = 0; offset < weights.length; offset++) energy += power[start + offset] * weights[offset];
    return energy;
  });
  const floor = Math.max(1e-10, Math.max(...bands) * 0.001);
  const log = bands.map(energy => Math.log(Math.max(floor, energy)));
  return phoneCosine.map(weights => log.reduce((sum, value, band) => sum + value * weights[band], 0));
}

function normalizeCepstra(cepstra: number[][], frames: PhoneFrame[]) {
  const result = new Float32Array(frames.length * phoneVectorSize);
  const active = frames.map(({ level }) => Math.max(0.06, Math.min(1, (level + 34) / 22)));
  const total = active.reduce((sum, weight) => sum + weight, 0);
  for (let k = 0; k < variancePriors.length; k++) {
    const mean = cepstra.reduce((sum, frame, index) => sum + frame[k] * active[index], 0) / total;
    const variance = cepstra.reduce((sum, frame, index) => sum + (frame[k] - mean) ** 2 * active[index], 0) / total;
    const scale = 1 / Math.sqrt(variancePriors[k] + variance * 0.65);
    for (let i = 0; i < frames.length; i++) {
      const before = cepstra[Math.max(0, i - 2)][k];
      const after = cepstra[Math.min(frames.length - 1, i + 2)][k];
      result[i * phoneVectorSize + k] = (cepstra[i][k] - mean * 0.8) * scale;
      result[i * phoneVectorSize + variancePriors.length + k] = (after - before) * scale * 0.32;
    }
  }
  return result;
}

export function analyzePhoneSpeech(samples: Float32Array, rate: number, learner: boolean): PhoneSpeech | AudioIssue {
  if (!Number.isFinite(rate) || rate <= 0) return "unclear";
  if (samples.length / rate > MAX_PRONUNCIATION_SECONDS) return "too_long";
  const waveform = resample(samples, rate);
  const bounds = speechBounds(waveform, learner, true);
  if (typeof bounds === "string") return bounds;
  const { levels, strong, noise, threshold, start, end } = bounds;
  const spectra = levels.slice(start, end).map((_, index) => spectrum(waveform, (start + index) * hop + hop / 2));
  const pitches = levels.slice(start, end).map((level, index) => level > threshold
    ? yinPitch(waveform, (start + index) * hop + hop / 2)
    : null);
  const voiced = pitches.filter(pitch => pitch !== null);
  if (learner && voiced.length < 4 && noise > strong * 0.33) return "unclear";
  const pitchCenter = voiced.length ? quantile(voiced, 0.5) : 0;
  const frames = pitches.map((pitch, index) => {
    const neighbors = pitches.slice(Math.max(0, index - 2), index + 3).filter(value => value !== null);
    return {
      level: 20 * Math.log10(Math.max(0.00001, levels[start + index]) / strong),
      pitch: pitch !== null && neighbors.length >= 3 ? quantile(neighbors, 0.5) - pitchCenter : null,
    };
  });
  return {
    frames,
    variants: phoneFilters.map(filters => normalizeCepstra(spectra.map(power => phoneCepstrum(power, filters)), frames)),
    start: start * hopSeconds,
    end: Math.min(waveform.length / sampleRate, end * hopSeconds),
  };
}
