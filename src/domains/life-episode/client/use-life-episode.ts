"use client";

import { createDraftStore } from "./draft-store";
import { useCallback, useEffect, useRef, useState } from "react";
import { createEpisode, episodeReducer } from "../engine";
import type { Episode, EpisodeEvent } from "../model";
import { createWideEvent } from "@/platform/observability/wide-events";
import { useAudioRecorder } from "@/platform/audio/use-audio-recorder";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { missionFor, type EpisodePack } from "../episode-pack";
import type { EpisodeServices } from "./mock-services";
import { episodeServiceError } from "./errors";
import { useEpisodeVoice } from "./use-episode-voice";

/** Owns the deterministic episode plus the transient UI state around it. AI and transcription arrive through `services`. */
export function useLifeEpisode(pack: EpisodePack, services: EpisodeServices, proficiency: number) {
  const [state, setState] = useState(() => createEpisode(pack, 1, proficiency));
  const stateRef = useRef(state);
  const pendingEvents = useRef<EpisodeEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(services.load));
  const [saving, setSaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [needsReload, setNeedsReload] = useState(false);
  const serviceError = useCallback((failure: unknown) => {
    const friendly = episodeServiceError(failure);
    setError(friendly.message); setNeedsReload(friendly.reload);
  }, []);
  const [captions, setCaptions] = useState(false);
  const [draftStore] = useState(createDraftStore);
  const [hasDraft, setHasDraft] = useState(false);
  const setDraftState = useCallback((next: string | ((current: string) => string)) => {
    const value = typeof next === "function" ? next(draftStore.get()) : next;
    draftStore.set(value); setHasDraft(Boolean(value.trim()));
  }, [draftStore]);
  const [lastReply, setLastReply] = useState<{ text: string; at: number } | null>(null);
  const episodeIdRef = useRef<string | null>(null);
  useEffect(() => { episodeIdRef.current = crypto.randomUUID(); }, [state.attempt]);
  const track = useCallback((action: string, outcome: "success" | "error" = "success") => {
    const event = createWideEvent("life_episode_interaction")
      .set("event.source", "client").set("episode.action", action).set("episode.pack", pack.id)
      .set("episode.session_id", episodeIdRef.current ?? "starting").set("episode.mock", services.mode !== "real")
      .set("episode.encounter", state.encounter?.id ?? "none").set("episode.phase", state.phase);
    if (outcome === "success") event.success().emit(); else event.failure("Episode service failed").emit();
  }, [pack.id, state.encounter?.id, state.phase, services.mode]);
  useEffect(() => {
    if (state.phase === "ringing" || state.phase === "resolved" || state.phase === "postcard") track(state.phase);
  }, [state.phase, track]);
  const request = useRef(0);
  const locked = useRef(false);
  const recorder = useAudioRecorder();
  const { cancelRecording } = recorder;
  const voice = useEpisodeVoice(pack, episodeIdRef, services.mode === "mock");
  const { speak, stop } = voice;
  const { enabled: sound, setEnabled: setSound, playSound } = useSoundEffects();
  const restore = useCallback((next: Episode) => { stateRef.current = next; setState(next); }, []);
  const dispatch = useCallback((event: EpisodeEvent) => {
    const next = episodeReducer(pack, stateRef.current, event);
    if (next === stateRef.current) return;
    if (services.checkpoint && event.type !== "npc_greeting" && !(event.type === "reply" && event.result)) {
      // Consecutive keystrokes reset the same clock. Keep a checkpoint atomic and bounded.
      if (event.type !== "draft_activity" || pendingEvents.current.at(-1)?.type !== "draft_activity") pendingEvents.current.push(event);
    }
    restore(next);
  }, [pack, restore, services]);
  const flush = useCallback(async () => {
    if (!services.checkpoint || !pendingEvents.current.length) return;
    const events = pendingEvents.current.splice(0);
    setSaving(true);
    try { await services.checkpoint(events); }
    catch (error) { pendingEvents.current.unshift(...events); throw error; }
    finally { setSaving(false); }
  }, [services]);
  useEffect(() => {
    if (!services.load) return;
    let cancelled = false;
    services.load().then(next => { if (!cancelled) { pendingEvents.current = []; restore(next); setLoading(false); } }).catch(() => { if (!cancelled) { setError("Couldn't load your day. Reload to try again."); setNeedsReload(true); } });
    return () => { cancelled = true; };
  }, [services, restore]);
  // Persist at game checkpoints and every two active minutes, never per frame or keystroke.
  useEffect(() => {
    if (loading) return;
    void flush().catch(serviceError);
  }, [state.phase, state.day, loading, flush, serviceError]);
  useEffect(() => {
    if (loading) return;
    const save = () => { if (!document.hidden) void flush().catch(serviceError); };
    const timer = setInterval(save, 120000);
    const hidden = () => { if (document.hidden) void flush().catch(() => undefined); };
    document.addEventListener("visibilitychange", hidden);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", hidden); };
  }, [flush, loading, serviceError]);
  const greetingRequest = useRef("");
  useEffect(() => {
    const e = state.encounter;
    if (!services.greeting || !e || e.greeted || loading || state.phase !== "encounter" || greetingRequest.current === e.runId) return;
    greetingRequest.current = e.runId;
    locked.current = true; setBusy(true);
    const token = ++request.current;
    void (async () => {
      try {
        await flush();
        const result = await services.greeting!({ pack, state: stateRef.current, utterance: "" });
        if (token !== request.current) return;
        if (result.savedState) restore(result.savedState); else dispatch({ type: "npc_greeting", result });
      } catch (failure) { if (token === request.current) serviceError(failure); }
      finally { if (token === request.current) { locked.current = false; setBusy(false); } }
    })();
  }, [state.phase, state.encounter, services, loading, flush, pack, restore, dispatch, serviceError]);

  // Time is active time: hidden tabs, menus, speech, recording and pending turns never consume patience.
  useEffect(() => {
    if (needsReload || loading || paused || busy || working || voice.speaking || voice.pending || recorder.isRecording || hasDraft) return;
    const timer = setInterval(() => { if (!document.hidden) dispatch({ type: "tick", ms: 250 }); }, 250);
    return () => clearInterval(timer);
  }, [needsReload, loading, paused, busy, working, voice.speaking, voice.pending, recorder.isRecording, hasDraft, dispatch]);

  const prompt = state.encounter?.prompt;
  const call = missionFor(pack, state.encounter?.missionId)?.kind === "event";
  const slow = (state.encounter?.slowed ?? false) || state.band === "low";
  const active = (state.phase === "encounter" || state.phase === "resolved") && (!services.greeting || state.encounter?.greeted || Boolean(error));
  const replay = useCallback(() => { if (prompt && sound && !paused && !recorder.isRecording) speak(prompt.text, { speaker: prompt.speaker, slow: true, phone: call }); }, [prompt, sound, paused, recorder.isRecording, speak, call]);

  useEffect(() => {
    if (active && sound && !paused && !recorder.isRecording && prompt?.text) speak(prompt.text, { speaker: prompt.speaker, slow, phone: call });
    return () => stop();
  }, [active, sound, paused, recorder.isRecording, state.encounter?.id, prompt?.text, prompt?.speaker, slow, call, speak, stop]);

  useEffect(() => {
    if (state.phase !== "ringing" || !sound || paused) return;
    playSound("notification.info");
    const timer = setInterval(() => { if (!document.hidden) playSound("notification.info"); }, 2600);
    return () => clearInterval(timer);
  }, [state.phase, sound, paused, playSound]);

  useEffect(() => { if (state.phase === "resolved" && sound) playSound("notification.success"); }, [state.phase, sound, playSound]);
  useEffect(() => { if (state.phase === "postcard") playSound("hero.complete"); }, [state.phase, playSound]);

  const resetTransient = useCallback(() => {
    request.current += 1; locked.current = false;
    setBusy(false); setError(""); setDraftState(""); setLastReply(null);
    stop(); cancelRecording();
  }, [stop, cancelRecording, setDraftState]);

  function restart() {
    resetTransient();
    if (stateRef.current.phase === "postcard") dispatch({ type: "next_day" });
    else if (!services.load) restore(createEpisode(pack, stateRef.current.seed + 1, proficiency, stateRef.current.attempt + 1));
    else return;
    setPaused(false);
  }

  async function send(text = draftStore.get()) {
    const e = state.encounter;
    const content = text.trim();
    if (!e || state.phase !== "encounter" || !content || locked.current || paused || needsReload) return;
    stop(); setError("");
    setLastReply({ text: content, at: Date.now() });
    const local = pack.detectRepair(content);
    if (local) {
      dispatch({ type: "reply", text: content });
      if (local === "ask_repeat") replay();
      setDraftState(current => current.trim() === content ? "" : current);
      return;
    }
    const token = ++request.current;
    locked.current = true; setBusy(true);
    setDraftState(current => current.trim() === content ? "" : current);
    try {
      track("turn_requested");
      await flush();
      const result = await services.turn({ pack, state, utterance: content });
      if (request.current !== token) return;
      track("turn_completed");
      if (result.savedState) restore(result.savedState);
      else dispatch({ type: "reply", text: content, result });
    } catch (failure) {
      if (request.current !== token) return;
      track("turn_failed", "error");
      serviceError(failure);
      setDraftState(content);
    } finally {
      if (request.current === token) { locked.current = false; setBusy(false); }
    }
  }

  async function toggleRecording() {
    if (busy || paused) return;
    if (!recorder.isRecording) { stop(); await recorder.startRecording(); return; }
    const token = ++request.current;
    locked.current = true; setBusy(true);
    try {
      const blob = await recorder.stopRecording();
      if (!blob || blob.size === 0) return;
      track("transcription_requested");
      const text = await services.transcribe(blob, state, pack);
      track("transcription_completed");
      if (request.current !== token) return;
      dispatch({ type: "draft_activity" });
      setDraftState(current => current.trim() ? `${current.trim()} ${text}` : text);
    } catch {
      if (request.current === token) setError("Couldn't hear that. Record again or type your reply.");
    } finally {
      if (request.current === token) { locked.current = false; setBusy(false); }
    }
  }

  return {
    state, dispatch, paused, busy, loading, saving, needsReload,
    reload: () => window.location.reload(), setWorking, captions, setCaptions, sound, draftStore, hasDraft, lastReply,
    error: error || recorder.error,
    pause: () => { setPaused(true); stop(); recorder.cancelRecording(); },
    resume: () => setPaused(false),
    toggleSound: () => { setSound(!sound); if (sound) stop(); },
    // Only starting or clearing a draft resets the silence timer; keystrokes in between don't touch game state.
    setDraft: (text: string) => { const had = Boolean(draftStore.get().trim()); setDraftState(text); if (had !== Boolean(text.trim())) dispatch({ type: "draft_activity" }); },
    send, start: (name: string) => { track("started"); dispatch({ type: "start", name }); }, restart,
    help: () => { track("help_opened"); dispatch({ type: "help" }); },
    restartEncounter: () => { resetTransient(); dispatch({ type: "restart_encounter" }); setPaused(false); },
    // With real characters the authored opening is only a fallback; show "thinking" until they greet.
    awaitingGreeting: state.phase === "encounter" && Boolean(services.greeting) && !state.encounter?.greeted && !error,
    replay, speaking: voice.speaking, voicePending: voice.pending, recording: recorder.isRecording, audioStream: recorder.audioStream,
    recordingDuration: recorder.duration, cancelRecording, toggleRecording,
  };
}

export type LifeEpisodeGame = ReturnType<typeof useLifeEpisode>;
