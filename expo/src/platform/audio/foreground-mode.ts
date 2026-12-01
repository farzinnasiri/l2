import { setAudioModeAsync } from 'expo-audio';

export function setLearningAudioMode(recording = false) {
  return setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: recording,
    shouldPlayInBackground: false,
    interruptionMode: 'doNotMix',
  });
}
