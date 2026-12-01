import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

const maxEntries = 50;
const maxAge = 3 * 24 * 60 * 60 * 1000;

function directory() {
  return new Directory(Paths.cache, 'l2-tts-pcm');
}

function entries() {
  const folder = directory();
  return folder.exists ? folder.list().filter((item): item is File => item instanceof File) : [];
}

export const ttsCache = {
  async get(key: string) {
    const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, key);
    const file = new File(directory(), digest);
    if (!file.exists) return null;
    if (Date.now() - (file.modificationTime ?? 0) > maxAge) {
      file.delete();
      return null;
    }
    const pcm = file.textSync();
    file.write(pcm);
    return pcm;
  },
  async set(key: string, pcm: string) {
    const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, key);
    const folder = directory();
    folder.create({ idempotent: true });
    const file = new File(folder, digest);
    file.create({ overwrite: true });
    file.write(pcm);
    const oldest = entries().filter(item => item.uri !== file.uri)
      .sort((a, b) => (a.modificationTime ?? 0) - (b.modificationTime ?? 0));
    for (const item of oldest.slice(0, Math.max(0, oldest.length + 1 - maxEntries))) item.delete();
  },
  async getStats() {
    const files = entries();
    return { count: files.length, estimatedSize: files.reduce((total, file) => total + file.size, 0) };
  },
  async clear() {
    const folder = directory();
    if (folder.exists) folder.delete();
  },
};
