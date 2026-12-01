import { File } from 'expo-file-system';

export function discardRecording(uri: string) {
  if (process.env.EXPO_OS === 'web') {
    URL.revokeObjectURL(uri);
    return;
  }
  try {
    new File(uri).delete();
  } catch {
    // The system can reclaim the audio cache if cleanup fails.
  }
}

export async function readRecording(uri: string, { keepFile = false }: { keepFile?: boolean } = {}) {
  try {
    if (process.env.EXPO_OS === 'web') {
      const blob = await (await fetch(uri)).blob();
      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      return { base64Audio, mimeType: blob.type.split(';')[0] || 'audio/webm' };
    }
    return { base64Audio: await new File(uri).base64(), mimeType: 'audio/mp4' };
  } finally {
    if (!keepFile) discardRecording(uri);
  }
}
