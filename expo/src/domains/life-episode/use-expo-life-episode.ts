import { useAction } from 'convex/react';
import { AudioModule, RecordingPresets, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from '@backend/_generated/api';
import { OPENAI_AUDIO_SAMPLE_RATE } from '@l2/platform/audio/encoding';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';
import { readRecording } from '@/platform/audio/read-recording';
import { loadSpeech, speechWav } from '@/domains/vocabulary/speech-wav';

export const isLifeForeground = () => Platform.OS === 'web'
  ? !document.hidden && document.hasFocus()
  : AppState.currentState === 'active';

function watchBackground(onBackground: (reason: 'hidden' | 'inactive') => void) {
  if (Platform.OS === 'web') {
    const listener = () => { if (document.hidden) onBackground('hidden'); };
    const blur = () => onBackground(document.hidden ? 'hidden' : 'inactive');
    document.addEventListener('visibilitychange', listener);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('visibilitychange', listener);
      window.removeEventListener('blur', blur);
    };
  }
  const subscription = AppState.addEventListener('change', value => {
    if (value !== 'active') onBackground('inactive');
  });
  return () => subscription.remove();
}

type LifeSpeechOptions = {
  voiceId: string;
  language: string;
  speed: 'slow' | 'normal' | 'fast';
  telephone?: boolean;
};

export function useLifeSpeech() {
  const speak = useAction(api.platform.ai.interface.generateSpeech);
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [requested, setRequested] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const activeRoute = useRef(false);
  const active = useRef<{ generation: number; release?: () => void }>({ generation: 0 });

  const stop = useCallback(() => {
    active.current.generation++;
    try { player.pause(); } catch { /* The player can already be released during navigation. */ }
    const release = active.current.release;
    active.current.release = undefined;
    try { release?.(); } catch { /* The OS can reclaim a temporary clip. */ }
    setRequested(false);
    setPrepared(false);
  }, [player]);
  useFocusEffect(useCallback(() => {
    activeRoute.current = true;
    const unsubscribe = watchBackground(stop);
    return () => { activeRoute.current = false; unsubscribe(); stop(); };
  }, [stop]));

  const fail = useCallback(() => {
    stop();
    setPlaybackError('Couldn’t play that line. Try replaying it or show the meaning.');
  }, [stop]);

  const play = useCallback(async (text: string, options: LifeSpeechOptions) => {
    if (!activeRoute.current || !isLifeForeground()) return;
    stop();
    setPlaybackError('');
    const generation = active.current.generation;
    setRequested(true);
    try {
      const pcm = await loadSpeech({ text, voiceId: options.voiceId, speed: options.speed, language: options.language }, speak);
      if (active.current.generation !== generation) return;
      const wav = speechWav(pcm);
      if (options.telephone) filterTelephone(wav);
      await setLearningAudioMode();
      if (active.current.generation !== generation) return;
      let uri: string;
      if (Platform.OS === 'web') {
        uri = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
        active.current.release = () => URL.revokeObjectURL(uri);
      } else {
        const file = new File(Paths.cache, `l2-life-${randomUUID()}.wav`);
        file.create();
        active.current.release = () => { if (file.exists) file.delete(); };
        file.write(wav);
        uri = file.uri;
      }
      player.replace({ uri });
      player.play();
      setPrepared(true);
    } catch {
      if (active.current.generation === generation) fail();
    }
  }, [fail, player, speak, stop]);

  useEffect(() => {
    if (!prepared) return;
    if (status.error) fail();
    else if (status.didJustFinish) stop();
  }, [fail, prepared, status.didJustFinish, status.error, stop]);

  return { play, stop, playbackError, isPlaying: prepared && status.playing, isLoading: requested && !status.playing };
}

function filterTelephone(wav: Uint8Array) {
  const samples = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const high = Math.exp(-2 * Math.PI * 300 / OPENAI_AUDIO_SAMPLE_RATE);
  const low = 1 - Math.exp(-2 * Math.PI * 3400 / OPENAI_AUDIO_SAMPLE_RATE);
  let previous = 0;
  let highPassed = 0;
  let bandPassed = 0;
  for (let offset = 44; offset < samples.byteLength; offset += 2) {
    const sample = samples.getInt16(offset, true);
    highPassed = high * (highPassed + sample - previous);
    bandPassed += low * (highPassed - bandPassed);
    previous = sample;
    samples.setInt16(offset, Math.max(-32768, Math.min(32767, bandPassed)), true);
  }
}

export function useLifeRecording() {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingError, setError] = useState('');
  const state = useRef({ active: false, starting: false, stopping: false, generation: 0 });

  const cancelRecording = useCallback(() => {
    const current = state.current;
    current.generation++;
    if (!current.active) return;
    current.active = false;
    current.stopping = true;
    setRecording(false);
    void recorder.stop().then(async () => {
      if (recorder.uri) await readRecording(recorder.uri);
    }).catch(() => {}).finally(async () => {
      await setLearningAudioMode().catch(() => {});
      current.stopping = false;
    });
  }, [recorder]);

  useFocusEffect(useCallback(() => {
    const unsubscribe = watchBackground(reason => {
      if (state.current.active || state.current.starting || state.current.stopping) {
        setError(reason === 'hidden' ? 'Recording stopped: tab was hidden' : 'Recording stopped when L2 left the foreground.');
      }
      cancelRecording();
    });
    return () => { unsubscribe(); cancelRecording(); };
  }, [cancelRecording]));

  async function startRecording() {
    const current = state.current;
    if (current.active || current.starting || current.stopping || !isLifeForeground()) return;
    current.starting = true;
    const generation = ++current.generation;
    setError('');
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (current.generation !== generation) return;
      if (!permission.granted) {
        setError('Allow microphone access to record your reply.');
        return;
      }
      await setLearningAudioMode(true);
      await recorder.prepareToRecordAsync();
      if (current.generation !== generation || !isLifeForeground()) {
        await recorder.stop().catch(() => {});
        return;
      }
      recorder.record();
      current.active = true;
      setRecording(true);
    } catch {
      if (current.generation === generation) setError('Could not start the microphone. Try again.');
    } finally {
      if (!current.active) await setLearningAudioMode().catch(() => {});
      current.starting = false;
    }
  }

  async function finishRecording() {
    const current = state.current;
    if (!current.active || current.stopping) return;
    const generation = current.generation;
    current.active = false;
    current.stopping = true;
    setRecording(false);
    setTranscribing(true);
    try {
      await recorder.stop();
      if (!recorder.uri) throw new Error('Missing recording');
      const text = await transcribe(await readRecording(recorder.uri));
      if (current.generation === generation && isLifeForeground()) {
        if (!text.trim()) setError('No speech detected. Try recording again.');
        return text;
      }
    } catch {
      if (current.generation === generation) setError('Couldn’t transcribe that recording. Try again.');
    } finally {
      await setLearningAudioMode().catch(() => {});
      current.stopping = false;
      setTranscribing(false);
    }
  }

  return { recording, recordingError, transcribing, startRecording, finishRecording, cancelRecording };
}
