import { OPENAI_AUDIO_SAMPLE_RATE } from "@shared/audio/encoding";
import { ttsCache } from "@/platform/audio/tts-cache";

type SpeechRequest = { text: string; voiceId: string; speed: "slow" | "normal" | "fast"; language: string };
const pendingSpeech = new Map<string, Promise<string>>();

export function loadSpeech(args: SpeechRequest, generate: (args: SpeechRequest) => Promise<string>) {
  const { voiceId, speed, language } = args;
  const text = args.text.trim();
  const key = `language-aware-v2|${text}|${voiceId}|${speed}|${language}`;
  const pending = pendingSpeech.get(key);
  if (pending) return pending;
  const request = (async () => {
    const cached = await ttsCache.get(key).catch(() => null);
    if (cached) return cached;
    const pcm = await generate({ ...args, text });
    if (!pcm) throw new Error("Speech audio was empty");
    await ttsCache.set(key, pcm).catch(() => {});
    return pcm;
  })().finally(() => pendingSpeech.delete(key));
  pendingSpeech.set(key, request);
  return request;
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const HEADER_BYTES = 44;

export function speechWav(base64: string) {
  const input = base64.replace(/=+$/, "");
  const dataLength = Math.floor(input.length * 6 / 8);
  if (!dataLength || dataLength % 2) throw new Error("Invalid speech audio");
  const bytes = new Uint8Array(HEADER_BYTES + dataLength);

  let bits = 0;
  let value = 0;
  let offset = HEADER_BYTES;
  for (const character of input) {
    const digit = BASE64.indexOf(character);
    if (digit < 0) throw new Error("Invalid speech audio");
    value = (value << 6) | digit;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes[offset++] = value >> bits;
    }
  }
  bytes.set(monoPcmWavHeader(dataLength, OPENAI_AUDIO_SAMPLE_RATE));
  return bytes;
}

export function monoPcmWavHeader(dataLength: number, sampleRate: number, trailingBytes = 0) {
  const bytes = new Uint8Array(HEADER_BYTES);
  const header = new DataView(bytes.buffer);
  header.setUint32(0, 0x52494646);
  header.setUint32(4, 36 + dataLength + trailingBytes, true);
  header.setUint32(8, 0x57415645);
  header.setUint32(12, 0x666d7420);
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, sampleRate, true);
  header.setUint32(28, sampleRate * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  header.setUint32(36, 0x64617461);
  header.setUint32(40, dataLength, true);
  return bytes;
}
