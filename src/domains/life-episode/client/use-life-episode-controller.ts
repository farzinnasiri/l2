"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import type { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { createEpisode, detectRepair, episodeReducer } from "../engine";
import type { EpisodeEvent, Move, TurnResult } from "../model";
import { Speed } from "@/platform/audio/model";
import { deliveryLine } from "../content";

export type LifeSpeechOptions = { languageOverride: "Italian"; speedOverride: Speed; telephone?: boolean };

type LifeTurn = typeof api.domains.life_episode.actions_interface.turn;

export type LifeEpisodeServices = {
  turn: (args: FunctionArgs<LifeTurn>) => Promise<FunctionReturnType<LifeTurn>>;
  createId: () => string;
  isForeground: () => boolean;
  capture: (event: string, payload: Record<string, unknown>) => void;
  play: (text: string, options: LifeSpeechOptions) => Promise<unknown>;
  prefetch: (text: string, options: LifeSpeechOptions) => Promise<unknown>;
  stop: () => void;
  isLoading: boolean;
  isPlaying: boolean;
  sound: boolean;
  setSound: (enabled: boolean) => void;
  playSound: (event: "notification.info" | "hero.complete") => void;
  recording: boolean;
  recordingError?: string | null;
  startRecording: () => Promise<unknown>;
  finishRecording: () => Promise<string | undefined>;
  cancelRecording: () => void;
};

export type LifeEpisodeGame = ReturnType<typeof useLifeEpisodeController>;

export function useLifeEpisodeController(
  learningProfileId: Id<"learningProfiles">,
  proficiency: number,
  { turn, createId, isForeground, capture, play, prefetch, stop, isLoading, isPlaying, sound, setSound, playSound,
    recording, recordingError, startRecording, finishRecording, cancelRecording }: LifeEpisodeServices,
) {
  const [state, setState] = useState(() => createEpisode(1, proficiency));
  const [episodeId, setEpisodeId] = useState(() => createId());
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [draft, setDraft] = useState("");
  const [moving, setMoving] = useState(false);
  const request = useRef(0);
  const locked = useRef(false);
  const movement = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dispatch = useCallback((event: EpisodeEvent) => setState(s => episodeReducer(s, event)), []);

  // Time is active time: hidden tabs, menus, audio, recording, travel and AI never consume patience.
  useEffect(() => {
    if (paused || busy || moving || isLoading || isPlaying || recording) return;
    const timer = setInterval(() => {
      if (isForeground()) dispatch({ type: "tick", ms: 250 });
    }, 250);
    return () => clearInterval(timer);
  }, [paused, busy, moving, isLoading, isPlaying, recording, dispatch, isForeground]);

  const prompt = state.encounter?.prompt;
  const promptText = prompt?.it;
  const call = state.encounter?.id === "call";
  const slowed = state.encounter?.slowed ?? false;
  const active = state.phase === "encounter" || state.phase === "resolved";
  const speed = slowed || state.band === "low" ? Speed.Slow : Speed.Normal;
  const replay = useCallback(() => {
    if (prompt && sound) void play(prompt.it, { languageOverride: "Italian", speedOverride: speed, telephone: call });
  }, [prompt, sound, play, speed, call]);

  useEffect(() => {
    if (active && sound && !paused && promptText) void play(promptText, { languageOverride: "Italian", speedOverride: speed, telephone: call });
    return () => stop();
  }, [active, sound, paused, promptText, speed, call, play, stop]); // One voiced beat, independent of timer ticks.

  // Warm the important authored openings through the app's existing persistent speech cache.
  useEffect(() => {
    if (state.phase !== "exploring" || !sound || state.callTriggered) return;
    void prefetch(deliveryLine(state.seed).it, { languageOverride: "Italian", speedOverride: Speed.Slow });
  }, [state.phase, state.callTriggered, state.seed, prefetch, sound]);

  useEffect(() => {
    if (state.phase !== "ringing" || !sound || paused) return;
    playSound("notification.info");
    const timer = setInterval(() => { if (isForeground()) playSound("notification.info"); }, 3000);
    return () => clearInterval(timer);
  }, [state.phase, sound, paused, playSound, isForeground]);

  const lastOutcome = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase !== "resolved" || !state.encounter) { lastOutcome.current = null; return; }
    const key = `${episodeId}:${state.encounter.id}:${state.outcome}:${state.revision}`;
    if (lastOutcome.current === key) return;
    lastOutcome.current = key;
    capture("life_encounter_completed", {
      episodeId, encounterId: state.encounter.id, outcome: state.outcome,
      turns: state.encounter.turn, silenceTicks: state.silenceTicks,
      repairMoves: state.repairMoves, maxHelpLevel: state.encounter.maxHelp,
    });
    if (state.encounter.id === "call") capture("life_call_resolved", { episodeId, outcome: state.callOutcome });
  }, [state, episodeId, capture]);

  const completed = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase !== "postcard" || completed.current === episodeId) return;
    completed.current = episodeId;
    capture("life_episode_completed", {
      episodeId, durationS: Math.round(state.elapsedMs / 1000), seed: state.seed, attempt: state.attempt,
      callOutcome: state.callOutcome, company: state.company, items: state.items,
      silenceTicks: state.silenceTicks, repairMoves: state.repairMoves, maxHelpLevel: state.maxHelp,
    });
    playSound("hero.complete");
  }, [state, episodeId, playSound, capture]);

  const resetTransient = useCallback(() => {
    request.current += 1; locked.current = false;
    if (movement.current) clearTimeout(movement.current);
    setMoving(false); setBusy(false); setError(""); setFallback(false); setDraft("");
    stop(); cancelRecording();
  }, [stop, cancelRecording]);

  useEffect(() => () => {
    request.current += 1;
    if (movement.current) clearTimeout(movement.current);
  }, []);

  function restart() {
    resetTransient();
    setState(s => createEpisode(s.seed + 1, proficiency, s.attempt + 1));
    setEpisodeId(createId()); setPaused(false);
  }

  async function send(text = draft, modality: "text" | "voice" = "text", useAuthored = false) {
    const e = state.encounter;
    const content = text.trim();
    if (!e || state.phase !== "encounter" || !content || locked.current || paused) return;
    stop(); setError("");
    const local = detectRepair(content);
    const callOnly: Move[] = ["answer_call", "ask_identity", "defer_callback"];
    if ((local && (!callOnly.includes(local) || e.id === "call")) || e.id === "parcel" || useAuthored) {
      dispatch({ type: "reply", text: content, offline: true });
      if (local === "ask_repeat") replay();
      setDraft(current => current.trim() === content ? "" : current);
      if (local) capture("life_repair_used", { episodeId, encounterId: e.id, move: local, inputModality: modality });
      setFallback(false);
      return;
    }
    const token = ++request.current;
    locked.current = true; setBusy(true);
    const args = {
      learningProfileId, episodeId, turnId: createId(), encounterId: e.id, beat: e.beat,
      slowed: e.slowed, seed: state.seed, name: state.name, items: state.items,
      history: e.lines.slice(-12), utterance: content,
    };
    try {
      const result = await turn(args);
      if (request.current !== token) return;
      dispatch({ type: "reply", text: content, result: result as TurnResult });
      setDraft(current => current.trim() === content ? "" : current);
      setFallback(false);
      capture("life_reply_sent", { episodeId, encounterId: e.id, inputModality: modality, move: result.learnerMove });
    } catch (cause) {
      if (request.current !== token) return;
      const message = cause instanceof Error ? cause.message : "Connection unavailable";
      const gated = /COACH_|AI_DAILY_LIMIT|profile|Unauthenticated|Unauthorized|already handled/i.test(message);
      setError(gated ? "This episode uses your role-play access. Check your coach availability and try again." : "The connection slipped. Try your reply again, or use the suggested line to keep going.");
      setFallback(!gated);
      capture("life_ai_turn_failed", { episodeId, encounterId: e.id, accessDenied: gated });
    } finally {
      if (request.current === token) { locked.current = false; setBusy(false); }
    }
  }

  async function toggleRecording() {
    if (busy || paused) return;
    if (!recording) { stop(); await startRecording(); return; }
    const token = ++request.current;
    locked.current = true; setBusy(true);
    try {
      const text = await finishRecording();
      if (!text) return;
      if (request.current !== token) return;
      setDraft(text); // Reviewing the transcript preserves learner control and repair detection.
      capture("life_voice_drafted", { episodeId, encounterId: state.encounter?.id });
    } catch {
      if (request.current === token) setError("Couldn't hear that. You can record again or type your reply.");
    } finally {
      if (request.current === token) { locked.current = false; setBusy(false); }
    }
  }

  function move(place: Parameters<typeof episodeReducer>[1] & { type: "move" }) {
    if (moving || paused || state.phase !== "exploring") return;
    setMoving(true);
    // World motion and interaction share one commit; the next encounter waits for arrival.
    movement.current = setTimeout(() => { dispatch(place); setMoving(false); }, 220);
  }

  function help() {
    dispatch({ type: "help" });
    capture("life_coach_help_used", { episodeId, encounterId: state.encounter?.id, beatId: state.encounter?.beat, level: Math.min(3, (state.encounter?.help ?? 0) + 1) });
  }

  function start(name: string) {
    dispatch({ type: "start", name });
    capture("life_episode_started", { episodeId, seed: state.seed, attempt: state.attempt, band: state.band });
  }

  return {
    state, dispatch, paused, pause: () => { setPaused(true); stop(); cancelRecording(); }, resume: () => setPaused(false),
    busy, error: error || recordingError, fallback, captions: captions || !sound, setCaptions,
    sound, toggleSound: () => { setSound(!sound); if (sound) stop(); },
    draft, setDraft, moving, move, send, help, start, restart,
    restartEncounter: () => { resetTransient(); dispatch({ type: "restart_encounter" }); setPaused(false); },
    replay, speaking: isPlaying || isLoading, recording, toggleRecording,
  };
}
