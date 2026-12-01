import { useAction } from 'convex/react';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import { api } from '@backend/_generated/api';
import { LANGUAGES, type LanguageCode } from '@l2/domains/learning-profile/languages';
import { speechWav } from '@/domains/vocabulary/speech-wav';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';

import { useL2 } from '@/shell/l2-provider';

let clipId = 0;

export function useVoicePreview() {
  const { profile } = useL2();
  const available = profile?.setupStatus === 'completed';
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const revision = useRef(0);
  const release = useRef<() => void>(null);
  const [activeVoice, setActiveVoice] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const stop = useCallback(() => {
    revision.current += 1;
    try { player.pause(); } catch { /* The player may already be released. */ }
    release.current?.();
    release.current = null;
  }, [player]);
  useFocusEffect(useCallback(() => stop, [stop]));

  async function play(text: string, language: LanguageCode, voiceId: string, speed: 'slow' | 'normal' | 'fast', toggle = true) {
    const wasActive = toggle && activeVoice === voiceId && status.playing;
    stop();
    setLoading(false);
    setError(false);
    if (wasActive || !available) return;
    const request = revision.current;
    setLoading(true);
    setActiveVoice(voiceId);
    let dispose: (() => void) | undefined;
    try {
      const bytes = speechWav(await speak({ text, language: LANGUAGES[language].label, voiceId, speed }));
      if (request !== revision.current) return;
      let uri: string;
      if (Platform.OS === 'web') {
        uri = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }));
        dispose = () => URL.revokeObjectURL(uri);
      } else {
        const file = new File(Paths.cache, `l2-voice-preview-${Date.now()}-${clipId++}.wav`);
        file.create();
        dispose = () => { try { if (file.exists) file.delete(); } catch { /* The OS can reclaim the cache. */ } };
        await file.write(bytes);
        uri = file.uri;
      }
      await setLearningAudioMode();
      if (request !== revision.current) return;
      player.replace({ uri });
      release.current = dispose;
      dispose = undefined;
      player.play();
    } catch {
      if (request === revision.current) setError(true);
    } finally {
      dispose?.();
      if (request === revision.current) setLoading(false);
    }
  }

  return { available, activeVoice, loading, playing: status.playing, error: error || !!status.error, play };
}
