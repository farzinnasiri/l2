import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, View } from "react-native";
import { Slider } from "@expo/ui/community/slider";
import { Mic, Play, RotateCcw, Square, Volume2 } from "lucide-react-native";
import {
  AudioModule, RecordingPresets, useAudioPlayer, useAudioPlayerStatus,
  useAudioRecorder, useAudioRecorderState, type RecordingOptions,
} from "expo-audio";
import { RecordingWaveform } from "@/platform/audio/recording-waveform";
import { setLearningAudioMode } from "@/platform/audio/foreground-mode";
import { File, Paths } from "expo-file-system";
import { Button, Card, Label, useColors } from "@/components/ui";
import type { ExamResponse } from "@backend/domains/assessment/model";
import { useExaminationPlayback } from "./examination-playback";
import { examinationError } from "./examination-model";

function voiceOptions(): RecordingOptions {
  const mimeType = ["audio/webm", "audio/mp4"].find((type) =>
    typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type));
  return {
    ...RecordingPresets.HIGH_QUALITY,
    numberOfChannels: 1,
    bitRate: 64000,
    isMeteringEnabled: true,
    web: { mimeType, bitsPerSecond: 64000 },
  };
}
const recordingLimitSeconds = 120;
const recordingInterrupted = "Recording stopped. You can record again.";

function appIsForeground() {
  return AppState.currentState === "active" && (Platform.OS !== "web" || !document.hidden);
}

function disposeRecording(uri: string) {
  try {
    if (Platform.OS === "web") URL.revokeObjectURL(uri);
    else {
      const file = new File(uri);
      if (file.exists) file.delete();
    }
  } catch { /* The cache can be reclaimed by the OS. */ }
}

export function ExaminationListening({ taskId, plays, loadAudio, onBusyChange, disabled }: {
  taskId: string;
  plays: number;
  loadAudio: (taskId: string) => Promise<string>;
  onBusyChange: (busy: boolean) => void;
  disabled: boolean;
}) {
  const colors = useColors();
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const active = useRef(true);
  const busyRef = useRef(false);
  const file = useRef<File | null>(null);
  const pendingAudio = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [consumed, setConsumed] = useState(0);
  const [canRetryPreparation, setCanRetryPreparation] = useState(false);
  const [resumable, setResumable] = useState(false);
  const [error, setError] = useState("");
  const playsLeft = Math.max(0, 2 - Math.max(plays, consumed));
  useEffect(() => {
    active.current = true;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") player.pause();
    });
    return () => {
      active.current = false;
      subscription.remove();
      const cached = file.current;
      try { if (cached?.exists) cached.delete(); } catch { /* The cache can be reclaimed by the OS. */ }
    };
  }, [player]);

  useEffect(() => {
    if (status.didJustFinish) setResumable(false);
  }, [status.didJustFinish]);

  async function play() {
    if (resumable) {
      await setLearningAudioMode().catch(() => {});
      if (active.current && AppState.currentState === "active") player.play();
      return;
    }
    if (busyRef.current || (!playsLeft && !pendingAudio.current)) return;
    busyRef.current = true;
    onBusyChange(true);
    setBusy(true);
    setError("");
    try {
      await setLearningAudioMode();
      if (!active.current || AppState.currentState !== "active") return;
      let bytes = pendingAudio.current;
      if (!bytes) {
        bytes = await loadAudio(taskId);
        if (!active.current) return;
        pendingAudio.current = bytes;
        setConsumed(Math.max(plays, consumed) + 1);
      }
      let uri = `data:audio/mpeg;base64,${bytes}`;
      if (process.env.EXPO_OS !== "web") {
        const audioFile = file.current ?? new File(Paths.cache, `l2-listening-${Date.now()}-${taskId}.mp3`);
        if (!file.current) {
          try {
            audioFile.create();
            await audioFile.write(bytes, { encoding: "base64" });
          } catch (error) {
            if (audioFile.exists) audioFile.delete();
            throw error;
          }
          if (!active.current && audioFile.exists) audioFile.delete();
          else file.current = audioFile;
        }
        uri = audioFile.uri;
      }
      if (!active.current) return;
      player.replace(uri);
      pendingAudio.current = null;
      setCanRetryPreparation(false);
      setResumable(true);
      if (AppState.currentState === "active") player.play();
    } catch (error) {
      if (active.current) {
        setCanRetryPreparation(pendingAudio.current !== null);
        setError(examinationError(error, "Could not play the recording. Try again."));
      }
    } finally {
      busyRef.current = false;
      if (active.current) {
        onBusyChange(false);
        setBusy(false);
      }
    }
  }

  const Icon = status.playing ? Square : Play;
  const disabledPlayback = disabled || busy || (!status.playing && !resumable && !canRetryPreparation && playsLeft === 0);
  return (
    <View style={styles.audio}>
      <Volume2 size={20} color={colors.muted} />
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabledPlayback, busy }}
        disabled={disabledPlayback} onPress={() => {
          if (status.playing) {
            player.pause();
            setResumable(false);
          } else void play();
        }}
        style={({ pressed }) => [styles.audioButton, { borderColor: colors.border, backgroundColor: colors.card,
          opacity: disabledPlayback && !busy ? 0.44 : pressed ? 0.72 : 1 }]}>
        {busy ? <ActivityIndicator size="small" color={colors.accent} /> : <Icon size={16} color={colors.text} />}
        <Label variant="caption" color={colors.text} style={styles.buttonText}>
          {busy ? "Loading…" : status.playing ? "Stop" : resumable ? "Resume recording" : canRetryPreparation ? "Retry audio" : "Play recording"}
        </Label>
      </Pressable>
      <Label variant="caption" style={styles.meta}>{2 - playsLeft}/2 listens</Label>
      {error || status.error ? <Label color={colors.danger} accessibilityLiveRegion="polite" style={{ width: "100%" }}>
        {error || "Could not play the recording. Tap Resume recording to retry."}
      </Label> : null}
    </View>
  );
}

export function ExaminationRecording({ response, onChange, onBusyChange, disabled }: {
  response: ExamResponse;
  onChange: (response: ExamResponse) => void;
  onBusyChange: (busy: boolean) => void;
  disabled: boolean;
}) {
  const colors = useColors();
  const recorder = useAudioRecorder(voiceOptions());
  const recording = useAudioRecorderState(recorder, 100);
  const playback = useExaminationPlayback();
  const recordingStarted = useRef(false);
  const preparing = useRef(false);
  const interrupted = useRef(false);
  const active = useRef(true);
  const operation = useRef(false);
  const webPreview = useRef<HTMLAudioElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const stop = useCallback(async () => {
    if (operation.current || !recordingStarted.current) return;
    operation.current = true;
    setBusy(true);
    let uri: string | null = null;
    try {
      const audioSeconds = recorder.getStatus().durationMillis / 1000;
      await recorder.stop();
      uri = recorder.uri;
      if (!active.current || interrupted.current || !appIsForeground()) return;
      if (!uri) throw new Error("Missing audio");
      let audioBase64: string;
      let mimeType = "audio/mp4";
      if (Platform.OS === "web") {
        const blob = await (await fetch(uri)).blob();
        mimeType = blob.type;
        audioBase64 = await webAudioBase64(blob);
      } else {
        audioBase64 = await new File(uri).base64();
      }
      if (!active.current || interrupted.current || !appIsForeground()) return;
      if (!audioBase64 || audioBase64.length > 2_000_000 || audioSeconds <= 0) {
        throw new Error("Invalid audio");
      }
      onChange({ ...response, audioBase64, mimeType, audioSeconds: Math.min(recordingLimitSeconds, audioSeconds) });
      recordingStarted.current = false;
    } catch {
      if (active.current && !interrupted.current) setError("Could not finish the recording. You can record again.");
    } finally {
      if (uri) disposeRecording(uri);
      recordingStarted.current = false;
      await setLearningAudioMode().catch(() => {});
      operation.current = false;
      if (active.current) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  }, [onBusyChange, onChange, recorder, response]);

  useEffect(() => {
    if (recording.durationMillis >= recordingLimitSeconds * 1000) void stop();
  }, [recording.durationMillis, stop]);

  useEffect(() => {
    function interrupt() {
      webPreview.current?.pause();
      if (!recordingStarted.current && !preparing.current) return;
      interrupted.current = true;
      setError(recordingInterrupted);
      void stop();
    }

    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") interrupt();
    });
    function visibilityChanged() {
      if (document.hidden) interrupt();
    }
    if (Platform.OS === "web") document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      subscription.remove();
      if (Platform.OS === "web") document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [stop]);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function start() {
    if (operation.current || recordingStarted.current || !appIsForeground()) return;
    operation.current = true;
    interrupted.current = false;
    onBusyChange(true);
    setBusy(true);
    setError("");
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!active.current) return;
      if (!permission.granted) {
        setError(permission.canAskAgain ? "Allow microphone access to record your answer."
          : "Allow microphone access in Settings to record your answer.");
        return;
      }
      if (!appIsForeground()) return;
      preparing.current = true;
      playback.stop();
      await setLearningAudioMode(true);
      if (!active.current || interrupted.current || !appIsForeground()) return;
      await recorder.prepareToRecordAsync();
      if (!active.current || interrupted.current || !appIsForeground()) {
        await recorder.stop().catch(() => {});
        if (recorder.uri) disposeRecording(recorder.uri);
        return;
      }
      recorder.record();
      recordingStarted.current = true;
    } catch {
      if (active.current && !interrupted.current) setError("Could not start the microphone. Try again.");
    } finally {
      preparing.current = false;
      if (!recordingStarted.current) {
        await setLearningAudioMode().catch(() => {});
        if (active.current) onBusyChange(false);
      }
      operation.current = false;
      if (active.current) setBusy(false);
    }
  }

  const savedRecording = Boolean(response.audioBase64 || response.audioStorageId);
  const previewKey = response.audioStorageId ?? response.taskId;
  const previewReady = playback.clip === previewKey && !playback.loading && !playback.error && playback.duration > 0;
  const previewSource = response.audioBase64
    ? `data:${response.mimeType ?? "audio/webm"};base64,${response.audioBase64}` : response.audioUrl;
  const RecordIcon = recording.isRecording ? Square : savedRecording ? RotateCcw : Mic;
  const disabledRecording = disabled || busy || !!response.audioBase64;
  return (
    <Card style={{ borderRadius: 12, backgroundColor: colors.background }}>
      <View style={styles.audio}>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabledRecording, busy }}
          disabled={disabledRecording} onPress={() => void (recordingStarted.current ? stop() : start())}
          style={({ pressed }) => [styles.audioButton, { borderColor: colors.accent, backgroundColor: colors.accent,
            opacity: disabledRecording ? 0.55 : pressed ? 0.72 : 1 }]}>
          {busy ? <ActivityIndicator size="small" color={colors.onAccent} /> : <RecordIcon size={16} color={colors.onAccent} />}
          <Label variant="caption" color={colors.onAccent} style={styles.buttonText}>
            {busy ? "Preparing…" : recording.isRecording ? "Stop" : savedRecording ? "Record again" : "Record response"}
          </Label>
        </Pressable>
        {recording.isRecording ? (
          <>
            {recording.metering !== undefined && <RecordingWaveform sample={recording.metering} elapsed={recording.durationMillis} />}
            <Label variant="caption" accessibilityLabel="Recording duration" style={[styles.meta, styles.time]}>
              {Math.floor(recording.durationMillis / 1000)}s / {recordingLimitSeconds}s
            </Label>
          </>
        ) : (
          <Label variant="caption" style={styles.meta}>{savedRecording && response.audioSeconds
            ? `${Math.round(response.audioSeconds)}s recorded` : `Up to ${recordingLimitSeconds / 60} minutes`}</Label>
        )}
      </View>
      {!busy && !recording.isRecording && !!previewSource && (Platform.OS === "web" ? (
        <audio ref={webPreview} controls preload="metadata" src={previewSource} aria-label="Your recorded answer"
          style={{ width: "100%", height: 44 }} />
      ) : (
        <>
          <Button
            label={playback.loading ? "Preparing audio…" : playback.playing ? "Pause playback" : "Play your answer"}
            variant="secondary" disabled={disabled || playback.loading}
            onPress={() => {
              if (!previewReady) void playback.toggle({
                key: previewKey, url: response.audioUrl, base64: response.audioBase64, mimeType: response.mimeType,
              });
              else if (playback.playing) playback.pause();
              else void playback.resume().catch(() => {});
            }}
          />
          {previewReady && <Slider accessibilityLabel="Seek your recorded answer" minimumValue={0}
            maximumValue={playback.duration} value={playback.position} disabled={disabled}
            onValueChange={seconds => void playback.seek(seconds).catch(() => {})} />}
          {playback.error ? <Label color={colors.danger} accessibilityLiveRegion="polite">Could not play your answer. Try again.</Label> : null}
        </>
      ))}
      {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  audio: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 6 },
  audioButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 8, borderWidth: 1, paddingHorizontal: 12 },
  buttonText: { fontFamily: "Inter-Medium", fontSize: 14, lineHeight: 20 },
  meta: { fontSize: 12, lineHeight: 16 },
  time: { fontVariant: ["tabular-nums"] },
});

function webAudioBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
