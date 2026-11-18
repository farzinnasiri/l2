"use client";

import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Volume2 } from "lucide-react";
import { missionFor, type EpisodePack } from "../episode-pack";
import type { LifeEpisodeGame } from "../client/use-life-episode";
import styles from "./life-game.module.css";

function useTypewriter(text: string) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const start = setTimeout(() => setShown(0), 0);
    const timer = setInterval(() => setShown(n => { if (n >= text.length) { clearInterval(timer); return n; } return n + 1; }), 24);
    return () => { clearTimeout(start); clearInterval(timer); };
  }, [text, reduce]);
  const count = reduce ? text.length : shown;
  return { visible: text.slice(0, count), done: count >= text.length, finish: () => setShown(text.length) };
}

/** Conversation content is independent of its spatial placement. Calls reuse it in the wrist panel. */
export function NpcSpeech({ game, pack, telephone = false }: { game: Pick<LifeEpisodeGame, "state" | "replay" | "sound" | "speaking" | "voicePending" | "captions" | "setCaptions" | "busy" | "awaitingGreeting">; pack: EpisodePack; telephone?: boolean }) {
  const e = game.state.encounter!;
  const person = pack.cast[missionFor(pack, e.missionId)?.characterId ?? e.prompt.speaker];
  const resolved = game.state.phase === "resolved";
  const line = useTypewriter(e.prompt.text);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setRevealed(false), 0); return () => clearTimeout(timer); }, [e.prompt.text]);
  const hidden = telephone && !revealed && !resolved;
  return <article className={telephone ? styles.callSpeech : styles.npcBubble} aria-label={telephone ? "Caller’s words" : `Talking with ${person.name}`}>
    <div className={styles.speaker}>
      {!telephone && <strong>{person.name}</strong>}
      <span className={styles.lineTools}>
        <button type="button" onClick={game.replay} disabled={!game.sound} aria-label="Hear it again, slowly" data-active={game.speaking} data-pending={game.voicePending} aria-busy={game.voicePending}><Volume2 size={16} /></button>
        <button type="button" onClick={() => game.setCaptions(!game.captions)} aria-pressed={game.captions} aria-label={game.captions ? "Hide English" : "Show English"}>EN</button>
      </span>
    </div>
    {game.awaitingGreeting ? <span className={styles.typing} role="status" aria-label={`${person.name} is about to speak`}><i /><i /><i /></span> : <button type="button" className={styles.npcLine} onClick={line.finish} lang={pack.language} dir={pack.direction} aria-live={hidden ? "off" : "polite"} disabled={hidden}>
      {hidden ? <span className={styles.blurred} aria-hidden="true">{e.prompt.text}</span> : <>{line.visible}{!line.done && <span className={styles.caret} />}</>}
    </button>}
    {telephone && !resolved && <button type="button" className={styles.revealWords} aria-pressed={revealed} onClick={() => { setRevealed(v => !v); line.finish(); }} lang={pack.language}>{revealed ? pack.copy.phone.hideWords : pack.copy.phone.showWords}</button>}
    {game.captions && !hidden && line.done && <p className={styles.translation}>{e.prompt.translation}</p>}
    {game.busy && !game.awaitingGreeting && <span className={styles.typing} role="status" aria-label="Thinking"><i /><i /><i /></span>}
  </article>;
}

/** Patience belongs to the person in the world, separate from their speech surface. */
export function NpcPatience({ game, pack }: { game: LifeEpisodeGame; pack: EpisodePack }) {
  const e = game.state.encounter;
  if (!e || game.state.phase === "resolved") return null;
  const remaining = Math.max(0, (e.patience - e.elapsedMs / pack.rules.silenceMs[game.state.band]) / pack.rules.patience);
  return <svg className={styles.patienceArc} data-low={remaining <= 0.3} viewBox="0 0 100 26" role="img" aria-label={remaining > 0.6 ? "Listening patiently" : remaining > 0.3 ? "Waiting for your reply" : "Ask for a moment"}>
    <path d="M 17.47 23.78 A 46 11 0 1 1 82.53 23.78" pathLength="100" vectorEffect="non-scaling-stroke" />
    <path d="M 17.47 23.78 A 46 11 0 1 1 82.53 23.78" pathLength="100" strokeDasharray={`${Math.min(1, remaining) * 100} 100`} vectorEffect="non-scaling-stroke" />
  </svg>;
}
