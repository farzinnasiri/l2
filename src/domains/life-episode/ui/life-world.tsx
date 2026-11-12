"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Lock, MapPin } from "lucide-react";
import type { CSSProperties } from "react";
import { CAST, PLACES } from "../content";
import type { Episode, Place } from "../model";
import styles from "./life-episode.module.css";

export function CastSprite({ index, className = "" }: { index: number; className?: string }) {
  return <span aria-hidden="true" className={`${styles.sprite} ${className}`} style={{ backgroundPosition: `${index * 25}% 0%` }} />;
}

export function LifeWorld({ state, onMove, disabled }: { state: Episode; onMove: (place: Place) => void; disabled: boolean }) {
  const reduced = useReducedMotion();
  const current = PLACES.find(p => p.id === state.place)!;
  const ready = ["collected", "neighbor"].includes(state.parcel);
  const activeSpeaker = state.encounter?.prompt.speaker;
  return <div className={styles.worldViewport} aria-label="Piazzetta dei Limoni">
    <div className={styles.scene} style={{ "--camera-x": `${(50 - current.walkX) * 0.8}%` } as CSSProperties}>
      <Image src="/life/piazzetta.png" alt="A sunny Italian piazza with your home, a vegetable market, a fountain, a newspaper kiosk and Nino's trattoria" fill priority sizes="(max-width: 640px) 190vw, 100vw" className={styles.worldArt} />
      <div className={styles.paths} aria-hidden="true">
        {state.phase === "exploring" && <span className={styles.youLabel} style={{ left: `${current.walkX}%`, top: `${current.walkY + 2}%` }}>Tu</span>}
      </div>
      {PLACES.map((place, i) => {
        const done = place.id === "mercato" ? state.items.length === 2 : place.id === "edicola" ? state.parcel === "collected" : place.id === "trattoria" ? state.lunchOrdered : false;
        const target = (!state.marketVisited && place.id === "mercato") || (state.parcel === "home" && place.id === "casa") || (state.parcel === "kiosk" && place.id === "edicola") || (ready && place.id === "trattoria");
        return <button key={place.id} type="button" disabled={disabled} className={`${styles.hotspot} ${target ? styles.target : ""}`} style={{ left: `${place.x}%`, top: `${place.y}%` }} aria-label={`Walk to ${place.name}`} aria-current={state.place === place.id ? "location" : undefined} onClick={() => onMove(place.id)} onKeyDown={event => {
          if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)) return;
          event.preventDefault();
          const next = (i + (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) + PLACES.length) % PLACES.length;
          const buttons = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(`.${styles.hotspot}`);
          buttons?.[next]?.focus();
        }}>
          {done ? <Check size={13} /> : place.id === "trattoria" && !ready ? <Lock size={12} /> : target ? <MapPin size={13} /> : <span className={styles.placeDot} />}
          {place.name}
        </button>;
      })}
      <div className={styles.worldNpc} style={{ left: "26%", top: "69%" }}><CastSprite index={1} /></div>
      <div className={styles.worldNpc} style={{ left: "72%", top: "44%" }}><CastSprite index={3} /></div>
      {state.company === "accepted" && <div className={styles.worldNpc} style={{ left: "78%", top: "47%" }}><CastSprite index={4} /></div>}
      {state.parcel === "home" && <div className={styles.worldNpc} style={{ left: "28%", top: "51%" }}><CastSprite index={2} /></div>}
      <motion.div className={styles.avatar} initial={false} animate={{ left: `${current.walkX}%`, top: `${current.walkY}%` }} transition={{ duration: reduced ? 0 : 0.55, ease: "easeInOut" }}><CastSprite index={0} /></motion.div>
      {activeSpeaker && activeSpeaker !== "learner" && state.phase === "encounter" && <div className={styles.speakerMarker} style={{ left: activeSpeaker === "rita" ? "26%" : activeSpeaker === "nino" || activeSpeaker === "chiara" ? "72%" : "28%", top: activeSpeaker === "rita" ? "54%" : "29%" }}>{CAST[activeSpeaker].name.split(" ").at(-1)} ···</div>}
    </div>
  </div>;
}
