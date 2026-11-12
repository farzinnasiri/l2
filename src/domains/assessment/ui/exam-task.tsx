"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Mic, Square, Play, Volume2, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LanguageCharacterKeyboard } from "@/components/ui/language-character-keyboard";
import { LiveWaveform } from "@/platform/audio/live-waveform";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { convertBlobToBase64 } from "@/platform/audio/encoding";
import type { ExamResponse, PublicExamTask } from "../model";
import { formatCount } from "@/lib/utils";

function Choices({
  prompt,
  options,
  value,
  onChange,
}: {
  prompt: string;
  options: string[];
  value: number;
  onChange: (value: number) => void;
}) {
  const groupId = useId();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-3 text-base font-medium leading-6">{prompt}</legend>
      {options.map((option, index) => (
        <label
          key={option}
          className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${value === index ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
        >
          <input
            type="radio"
            name={groupId}
            aria-label={option}
            checked={value === index}
            onChange={() => onChange(index)}
            className="size-4 accent-primary"
          />
          <span className="text-sm leading-6">{option}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Recording({
  task,
  response,
  onChange,
  onRecordingChange,
}: {
  task: PublicExamTask;
  response: ExamResponse;
  onChange: (response: ExamResponse) => void;
  onRecordingChange: (active: boolean) => void;
}) {
  const recorder = useAudioRecorder();
  const [audioUrl, setAudioUrl] = useState<string | null>(() =>
    response.audioBase64
      ? `data:${response.mimeType ?? "audio/webm"};base64,${response.audioBase64}`
      : (response.audioUrl ?? null),
  );
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);
  useEffect(() => {
    onRecordingChange(recorder.isRecording || saving || opening);
    return () => onRecordingChange(false);
  }, [recorder.isRecording, saving, opening, onRecordingChange]);
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );
  async function stop() {
    const seconds = recorder.duration;
    setSaving(true);
    try {
      const blob = await recorder.stopRecording();
      if (!blob || blob.size === 0)
        throw new Error("No recording was captured. Try again.");
      if (seconds > 120 || blob.size > 1_500_000)
        throw new Error("Keep your recording under two minutes.");
      const audioBase64 = await convertBlobToBase64(blob);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(blob);
      setAudioUrl(urlRef.current);
      onChange({
        ...response,
        audioBase64,
        mimeType: blob.type,
        audioSeconds: seconds,
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Recording could not be prepared.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center gap-3">
        {recorder.isRecording ? (
          <>
            <Button className="h-11 gap-2" onClick={() => void stop()}>
              <Square className="size-4" />
              Stop
            </Button>
            <div
              role="img"
              aria-label="Live microphone signal"
              className="min-w-32 flex-1"
            >
              <LiveWaveform
                audioStream={recorder.audioStream}
                onStop={() => void stop()}
                onCancel={recorder.cancelRecording}
                duration={recorder.duration}
              />
            </div>
            <span
              role="status"
              className="text-xs tabular-nums text-muted-foreground"
            >
              {recorder.duration}s / 120s
            </span>
          </>
        ) : (
          <>
            <Button
              className="h-11 gap-2"
              disabled={saving || opening}
              onClick={async () => {
                setError(null);
                setOpening(true);
                try {
                  await recorder.startRecording();
                } finally {
                  setOpening(false);
                }
              }}
            >
              {saving || opening ? (
                <Loader2 className="size-4 animate-spin" />
              ) : response.audioBase64 || response.audioStorageId ? (
                <RotateCcw className="size-4" />
              ) : (
                <Mic className="size-4" />
              )}
              {opening
                ? "Connecting microphone…"
                : saving
                  ? "Preparing…"
                  : response.audioBase64 || response.audioStorageId
                    ? "Record again"
                    : "Record response"}
            </Button>
            <span className="text-xs text-muted-foreground">
              {response.audioBase64 || response.audioStorageId
                ? `${response.audioSeconds}s recorded`
                : "Up to 2 minutes"}
            </span>
          </>
        )}
      </div>
      {audioUrl && !recorder.isRecording && (
        <audio
          controls
          src={audioUrl}
          className="h-10 w-full"
          aria-label={`Your recording for ${task.title}`}
        />
      )}
      {(error || recorder.error) && (
        <p role="alert" className="text-sm text-destructive">
          {error || recorder.error}
        </p>
      )}
    </div>
  );
}

function Listening({
  task,
  response,
  onChange,
  loadAudio,
}: {
  task: PublicExamTask;
  response: ExamResponse;
  onChange: (response: ExamResponse) => void;
  loadAudio: (taskId: string) => Promise<string>;
}) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const active = useRef(true);
  const latestResponse = useRef(response);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    latestResponse.current = response;
  }, [response]);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      audio.current?.pause();
    };
  }, []);
  async function play() {
    setBusy(true);
    setError(null);
    try {
      const base64 = await loadAudio(task.id);
      if (!active.current) return;
      audio.current ??= new Audio(`data:audio/mp3;base64,${base64}`);
      audio.current.onended = () => setPlaying(false);
      audio.current.currentTime = 0;
      await audio.current.play();
      if (!active.current) {
        audio.current.pause();
        return;
      }
      setPlaying(true);
      onChange({
        ...latestResponse.current,
        playbackCount: (latestResponse.current.playbackCount ?? 0) + 1,
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "The recording could not be played. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <Volume2 className="size-5 text-muted-foreground" />
      <Button
        variant="outline"
        className="min-h-11 gap-2"
        disabled={busy || (!playing && (response.playbackCount ?? 0) >= 2)}
        onClick={() => {
          if (playing) {
            audio.current?.pause();
            setPlaying(false);
          } else void play();
        }}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" />
        ) : playing ? (
          <Square className="size-4" />
        ) : (
          <Play className="size-4" />
        )}
        {busy ? "Loading…" : playing ? "Stop" : "Play recording"}
      </Button>
      <span className="text-xs text-muted-foreground">
        {response.playbackCount ?? 0}/2 listens
      </span>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function ExamTask({
  task,
  questionIndex,
  response,
  onChange,
  loadAudio,
  onRecordingChange,
}: {
  task: PublicExamTask;
  questionIndex: number;
  response: ExamResponse;
  onChange: (response: ExamResponse) => void;
  loadAudio: (taskId: string) => Promise<string>;
  onRecordingChange: (active: boolean) => void;
}) {
  const textInput = useRef<HTMLTextAreaElement>(null);
  const words = response.text.trim().split(/\s+/u).filter(Boolean).length;
  function choose(index: number, value: number) {
    const choices = Array.from(
      { length: task.kind === "comprehension" ? task.questions.length : 1 },
      (_, i) => response.choices[i] ?? -1,
    );
    choices[index] = value;
    onChange({ ...response, choices });
  }
  const question =
    task.kind === "comprehension" ? task.questions[questionIndex] : null;
  return (
    <div
      className={
        task.kind === "comprehension"
          ? "space-y-5"
          : "mx-auto max-w-xl space-y-5"
      }
    >
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {task.title}
        </h1>
        {(task.kind === "choice" || task.kind === "gap") && (
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {task.instruction}
          </p>
        )}
      </div>
      {task.section === "listening" && (
        <Listening
          task={task}
          response={response}
          onChange={onChange}
          loadAudio={loadAudio}
        />
      )}
      {task.kind === "comprehension" && question ? (
        <div
          className={
            task.passage
              ? "grid items-start gap-6 lg:grid-cols-2 lg:gap-8"
              : "mx-auto max-w-xl"
          }
        >
          {task.passage && (
            <div
              lang="it"
              tabIndex={0}
              aria-label="Reading passage"
              className="max-h-[34dvh] overflow-y-auto whitespace-pre-line rounded-xl bg-muted/35 p-4 text-base leading-7 outline-offset-4 lg:max-h-[calc(100dvh-19rem)] lg:p-5"
            >
              {task.passage}
            </div>
          )}
          <div>
            <Choices
              prompt={question.prompt}
              options={question.options}
              value={response.choices[questionIndex] ?? -1}
              onChange={(value) => choose(questionIndex, value)}
            />
          </div>
        </div>
      ) : task.kind === "production" ? (
        <>
          <p className="whitespace-pre-line text-base leading-7">
            {task.prompt}
          </p>
          {task.section === "speaking" ? (
            <Recording
              task={task}
              response={response}
              onChange={onChange}
              onRecordingChange={onRecordingChange}
            />
          ) : (
            <div className="space-y-2">
              <label htmlFor="exam-writing" className="sr-only">
                Your response in Italian
              </label>
              <Textarea
                ref={textInput}
                id="exam-writing"
                lang="it"
                spellCheck={false}
                autoComplete="off"
                className="min-h-36 text-base leading-7"
                value={response.text}
                onChange={(event) =>
                  onChange({
                    ...response,
                    text: event.target.value.slice(0, 6000),
                  })
                }
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{formatCount(words, "word")}</span>
                <span>
                  {task.minWords}–{task.maxWords} words suggested
                </span>
              </div>
              <LanguageCharacterKeyboard
                language="it"
                onInsert={(character) => {
                  const field = textInput.current;
                  const from = field?.selectionStart ?? response.text.length;
                  const to = field?.selectionEnd ?? from;
                  onChange({
                    ...response,
                    text:
                      response.text.slice(0, from) +
                      character +
                      response.text.slice(to),
                  });
                  field?.focus();
                }}
              />
            </div>
          )}
        </>
      ) : task.kind === "gap" ? (
        <div className="space-y-4">
          <p lang="it" className="text-xl leading-8">
            {task.prompt}
          </p>
          {/* A reference list, not buttons: the gap is answered by typing. */}
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Word bank: </span>
            <span lang="it">
              {task.options.map((option, optionIndex) => (
                <span key={option}>
                  {optionIndex > 0 && <span aria-hidden="true"> · </span>}
                  <span className="break-words">{option}</span>
                </span>
              ))}
            </span>
          </p>
          <label htmlFor="exam-gap" className="block text-sm font-medium">
            Type the missing word
          </label>
          <Input
            id="exam-gap"
            lang="it"
            spellCheck={false}
            autoComplete="off"
            className="h-11 text-base"
            value={response.text}
            onChange={(event) =>
              onChange({ ...response, text: event.target.value.slice(0, 300) })
            }
          />
        </div>
      ) : task.kind === "choice" ? (
        <div lang="it">
          <Choices
            prompt={task.prompt}
            options={task.options}
            value={response.choices[0] ?? -1}
            onChange={(value) => choose(0, value)}
          />
        </div>
      ) : null}
    </div>
  );
}
