"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Phone, PhoneOff } from "lucide-react";
import { missionFor, type EpisodePack } from "../episode-pack";
import type { LifeEpisodeGame } from "../client/use-life-episode";
import { NpcSpeech } from "./npc-speech";
import styles from "./life-game.module.css";

/** Upright paper panel; the world anchor adapter connects its corners to the wrist socket. */
export function PhoneCall({ game, pack }: { game: LifeEpisodeGame; pack: EpisodePack }) {
  const { state } = game;
  const ringing = state.phase === "ringing", ended = state.phase === "resolved";
  const known = Boolean(state.encounter?.identityKnown);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (ringing || ended || game.paused) return;
    const timer = setInterval(() => setSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [ringing, ended, game.paused]);
  return <motion.aside className={styles.callPanel} initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label={ringing ? "Your phone is ringing" : "Phone call"}>
    <div className={styles.callHeader}>
      <Phone size={18} />
      <div><small lang={pack.language}>{ringing ? pack.copy.phone.incoming : ended ? pack.copy.phone.ended : pack.copy.phone.active}</small>
        <strong lang={pack.language}>{known ? pack.cast[missionFor(pack, state.encounter?.missionId)!.characterId].name : pack.copy.phone.unknown}</strong></div>
      {!ringing && <time className={styles.callTimer}>{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</time>}
    </div>
    {ringing ? <>
      <p className={styles.callCue}>Try «<span lang={pack.language}>{pack.repairLabels.answer_call}</span>»</p>
      <div className={styles.callActions}>
        <button type="button" className={styles.ghostButton} onClick={() => game.dispatch({ type: "miss_call" })}><PhoneOff size={16} />{pack.copy.phone.decline}</button>
        <button type="button" className={styles.primaryButton} autoFocus onClick={() => game.dispatch({ type: "answer" })}><Phone size={16} />{pack.copy.phone.answer}</button>
      </div>
    </> : <>
      <span className={styles.voiceBars} aria-hidden="true" data-active={game.speaking || game.busy}>{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 70}ms` }} />)}</span>
      <NpcSpeech key={state.encounter?.prompt.text} game={game} pack={pack} telephone />
      {!ended && <button type="button" className={styles.hangUp} onClick={() => void game.send(pack.repairLabels.defer_callback)} disabled={game.busy}><PhoneOff size={16} />{pack.copy.phone.hangUp}</button>}
    </>}
  </motion.aside>;
}
