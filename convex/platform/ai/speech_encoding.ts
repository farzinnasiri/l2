import { Mp3Encoder } from "@breezystack/lamejs";

/** OpenRouter's Gemini speech adapter returns mono, signed 16-bit LE PCM at 24 kHz. */
export function conversationalPcmToMp3(pcm: ArrayBuffer): Uint8Array {
  if (!pcm.byteLength || pcm.byteLength % 2 || pcm.byteLength > 5_000_000) throw new Error("Invalid conversational PCM audio");
  const view = new DataView(pcm);
  const samples = new Int16Array(pcm.byteLength / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true);
  const encoder = new Mp3Encoder(1, 24000, 64);
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < samples.length; i += 1152) chunks.push(new Uint8Array(encoder.encodeBuffer(samples.subarray(i, i + 1152))));
  chunks.push(new Uint8Array(encoder.flush()));
  return Buffer.concat(chunks);
}
