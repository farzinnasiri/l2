import { useAction } from 'convex/react';
import { AudioModule, RecordingPresets, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { readRecording } from '@/platform/audio/read-recording';
import { Mic, Square, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, View } from 'react-native';
import { api } from '@backend/_generated/api';
import { IconButton, Label, useColors } from '@/components/ui';
import { setLearningAudioMode } from '@/platform/audio/foreground-mode';
import { RecordingWaveform } from '@/platform/audio/recording-waveform';

const recordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
};

export function CoachDictation({ disabled, expanded = false, compact = false, autoStart = false, label = 'Dictate a message', onText, onBusy, onError }: {
  disabled: boolean; expanded?: boolean; compact?: boolean; autoStart?: boolean; label?: string;
  onText: (text: string) => void; onBusy: (busy: boolean) => void; onError: (message: string) => void;
}) {
  const colors = useColors();
  const transcribe = useAction(api.platform.ai.interface.transcribe);
  const recorder = useAudioRecorder(recordingOptions);
  const state = useAudioRecorderState(recorder, 100);
  const active = useRef(false);
  const working = useRef(false);
  const alive = useRef(false);
  const handlers = useRef({ onText, onBusy, onError });
  const [locked, setLocked] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recording, setRecording] = useState(false);

  useEffect(() => { handlers.current = { onText, onBusy, onError }; }, [onText, onBusy, onError]);

  const stop = useCallback(async (discard = false) => {
    if (!active.current || working.current) return;
    working.current = true;
    active.current = false;
    if (alive.current) { setLocked(true); setRecording(false); setTranscribing(!discard); }
    try {
      await recorder.stop();
      if (discard || !alive.current) return;
      const uri = recorder.uri;
      if (!uri) throw new Error('No recording');
      const audio = await readRecording(uri);
      if (discard || !alive.current) return;
      const text = await transcribe(audio);
      if (!alive.current) return;
      if (text.trim()) handlers.current.onText(text.trim());
      else handlers.current.onError('No speech was detected. Your draft is still here. Try recording again.');
    } catch {
      if (alive.current && !discard) handlers.current.onError('Could not transcribe that recording. Your draft is still here. Try recording again.');
    } finally {
      await setLearningAudioMode().catch(() => {});
      working.current = false;
      if (alive.current) { setLocked(false); setTranscribing(false); handlers.current.onBusy(false); }
    }
  }, [recorder, transcribe]);

  useEffect(() => {
    alive.current = true;
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'background') void stop(true);
    });
    return () => { alive.current = false; subscription.remove(); void stop(true); };
  }, [stop]);

  async function start() {
    if (disabled || working.current || active.current) return;
    working.current = true; setLocked(true); onBusy(true); onError('');
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        if (alive.current) onError(permission.canAskAgain
          ? 'Allow microphone access when you try dictating again.'
          : 'Allow microphone access in your device or browser settings, then try again.');
        return;
      }
      if (!alive.current) return;
      await setLearningAudioMode(true);
      await recorder.prepareToRecordAsync();
      if (!alive.current || AppState.currentState === 'background') return;
      recorder.record();
      active.current = true;
      setRecording(true);
    } catch { if (alive.current) onError('Could not start the microphone. Try again.'); }
    finally {
      working.current = false;
      if (!active.current) { await setLearningAudioMode().catch(() => {}); if (alive.current) onBusy(false); }
      if (alive.current) setLocked(false);
    }
  }

  const started = useRef(false);
  useEffect(() => {
    if (!autoStart || started.current) return;
    started.current = true;
    void start();
  });

  const Icon = recording ? Square : Mic;
  const unavailable = locked || (disabled && !recording);
  const elapsed = Math.floor(state.durationMillis / 1000);
  const target = compact ? 36 : 44;
  return <View style={{ flexDirection: 'row', alignItems: 'center', flex: expanded ? 1 : undefined, minHeight: target }}>
    {recording && <>
      <IconButton icon={X} size={16} label="Cancel dictation" onPress={() => void stop(true)} />
      {expanded && <RecordingWaveform sample={state.metering ?? -60} elapsed={state.durationMillis} />}
      <Label variant="caption" color={colors.danger}>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</Label>
    </>}
    {expanded && locked && !recording && <Label variant="caption" accessibilityLiveRegion="polite">
      {transcribing ? 'Transcribing recording…' : 'Preparing microphone…'}
    </Label>}
    <Pressable accessibilityRole="button"
      accessibilityLabel={recording ? 'Stop dictating' : transcribing ? 'Transcribing recording' : locked ? 'Preparing microphone' : label}
      disabled={unavailable} accessibilityState={{ disabled: unavailable, busy: locked }} onPress={() => void (recording ? stop() : start())}
      style={{ alignItems: 'center', justifyContent: 'center', width: target, height: target, borderRadius: target / 2,
        backgroundColor: recording ? colors.accentSoft : 'transparent', opacity: unavailable && !locked ? 0.4 : 1 }}>
      {locked ? <ActivityIndicator size="small" color={colors.muted} /> : <Icon size={compact ? 16 : 20} color={recording ? colors.danger : colors.text} />}
    </Pressable>
  </View>;
}

