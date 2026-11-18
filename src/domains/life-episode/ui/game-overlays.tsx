"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { interpolate, missionFor, type EpisodePack } from "../episode-pack";
import type { LifeEpisodeGame } from "../client/use-life-episode";
import { Stamp } from "./game-art";
import styles from "./life-game.module.css";

export function TitleScreen({ pack, defaultName, onStart, disabled }: { pack: EpisodePack; defaultName: string; onStart: (name: string) => void; disabled: boolean }) {
  const [name, setName] = useState(defaultName);
  return <motion.section className={styles.title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.4 } }} aria-label="Start your day">
    <div className={styles.titleCard}>
      <h1 className={styles.titleHeading} lang={pack.language}>{pack.title}</h1>
      <p className={styles.titleLead}>A city to live in. A new day in {pack.languageName}.</p>
      <form className={styles.titleForm} onSubmit={event => { event.preventDefault(); if (name.trim() && !disabled) onStart(name); }}>
        <input id="life-name" value={name} maxLength={32} placeholder="Your first name" aria-label="What should the neighbors call you?" onChange={event => setName(event.target.value)} autoComplete="given-name" required />
        <button type="submit" className={styles.primaryButton} disabled={disabled || !name.trim()}>{disabled ? "Loading your day…" : "Start"} <ArrowRight size={17} /></button>
      </form>
    </div>
  </motion.section>;
}

export function TimeSkip({ to, label }: { to: string; label: string }) {
  return <motion.div className={styles.timeSkip} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} aria-live="polite">
    <motion.span initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }}>{label}</motion.span>
    <motion.b initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}>{to}</motion.b>
  </motion.div>;
}

export function Postcard({ game, pack, photo }: { game: LifeEpisodeGame; pack: EpisodePack; photo: string | null }) {
  const { state } = game;
  const [english, setEnglish] = useState(false);
  const lines = state.board.filter(run => run.status === "completed").map(run => {
    const mission = missionFor(pack, run.missionId)!;
    return { text: interpolate(mission.title, run.parameters, state.name), translation: interpolate(mission.goal, run.parameters, state.name) };
  });
  const phrases = state.board.flatMap(run => run.phrases).slice(-3);
  const used = (Object.keys(pack.repairLabels) as (keyof typeof pack.repairLabels)[]).filter(move => state.repairMoves.includes(move));
  return <motion.section className={styles.postcardScene} initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label="Your day in the neighborhood">
    <motion.div className={styles.postcard} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.2 }}>
      <div className={styles.postcardPhoto}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a local canvas snapshot, not a remote asset */}
        {photo ? <img src={photo} alt="Your piazza at the end of the day" /> : null}
      </div>
      <div className={styles.postcardBack}>
        <Stamp className={styles.stamp} label={pack.copy.stamp} colors={pack.world.city.colors} />
        <p className={styles.postcardGreeting} lang={english ? "en" : pack.language}>{english ? `Dear ${state.name},` : pack.copy.postcardGreeting(state.name)}</p>
        <p className={styles.missionMeta}>Day {state.day} · {lines.length} {lines.length === 1 ? "mission" : "missions"} done</p>
        <ul className={styles.postcardLines}>
          {lines.map((line, i) => <li key={i}><Check size={14} strokeWidth={3} /><span lang={english ? "en" : pack.language}>{english ? line.translation : line.text}</span></li>)}
        </ul>
        {phrases.length > 0 && <div className={styles.postcardPhrases}>{phrases.map((phrase, i) => <p key={i} lang={pack.language}>«{phrase}»</p>)}</div>}
        {state.notes.slice(-2).map((note, i) => <p className={styles.postcardNote} key={i}><s>{note.learnerSaid}</s><br /><b lang={pack.language}>{note.better}</b><small>{note.why}</small></p>)}
        {used.length > 0 && <div className={styles.collection}>{used.map(move => <span key={move} lang={pack.language}>{pack.repairLabels[move]}</span>)}</div>}
        <button type="button" className={styles.flip} onClick={() => setEnglish(v => !v)}>{english ? pack.languageName : "English"}</button>
      </div>
    </motion.div>
    <motion.div className={styles.postcardActions} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
      <button type="button" className={styles.primaryButton} onClick={game.restart}><RotateCcw size={16} /> Start Day {state.day + 1}</button>
      <Link href="/home" className={styles.ghostButton}>Back to L2</Link>
    </motion.div>
  </motion.section>;
}

export function PauseMenu({ game }: { game: LifeEpisodeGame }) {
  return <Dialog open={game.paused} onOpenChange={open => { if (!open) game.resume(); }}>
    <DialogContent className={styles.pause} showCloseButton={false}>
      <L2Face size="dock" expression="sleepy" />
      <DialogTitle className={styles.pauseTitle}>Paused</DialogTitle>
      <DialogDescription className="sr-only">Every timer is stopped.</DialogDescription>
      <div className={styles.pauseActions}>
        <button type="button" className={styles.primaryButton} onClick={game.resume} autoFocus><Play size={16} /> Resume</button>
        <button type="button" className={styles.ghostButton} onClick={game.toggleSound}>{game.sound ? <><VolumeX size={16} /> Sound off</> : <><Volume2 size={16} /> Sound on</>}</button>
        {game.state.phase === "encounter" && <button type="button" className={styles.ghostButton} onClick={game.restartEncounter}><RotateCcw size={16} /> Restart conversation</button>}
        {game.state.phase === "exploring" && <button type="button" className={styles.ghostButton} onClick={() => { game.dispatch({ type: "end_day" }); game.resume(); }}>End the day</button>}
        <Link href="/home" className={styles.ghostButton}><ArrowLeft size={16} /> Leave</Link>
      </div>
    </DialogContent>
  </Dialog>;
}
