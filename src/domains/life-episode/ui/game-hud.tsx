"use client";

import { visibleBoard } from "../engine";
import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, MapPin, Pause, ShoppingBasket, Smartphone, Sun, X } from "lucide-react";
import { interpolate, missionFor, type EpisodePack } from "../episode-pack";
import type { Episode } from "../model";
import { distance, type CityTheme, type WorldPoint } from "../world";
import { ItemIcon, type ItemId } from "./game-art";
import type { WorldControls } from "./scene/piazza-scene";
import styles from "./life-game.module.css";

export function formatEuro(value: number) { return `€ ${value.toFixed(2).replace(".", ",")}`; }
export function walletFor(state: Episode) { return state.walletCents / 100; }

export function TopBar({ pack, clock, wallet, onPause, phoneBadge, onPhone, day }: {
  day: number; pack: EpisodePack; clock: string; wallet: number; onPause: () => void; phoneBadge: number; onPhone: () => void;
}) {
  return <header className={styles.topBar}>
    <div className={styles.topCluster}>
      <Link href="/home" className={styles.iconButton} aria-label="Leave the episode"><ArrowLeft size={18} /></Link>
      <span className={styles.chip} aria-label={`$Day ${day}, ${clock}`}><Sun size={16} className={styles.sun} /><span className={styles.chipLabel} lang={pack.language}>Day {day}</span><b>{clock}</b></span>
    </div>
    <div className={styles.topCluster}>
      <span className={styles.chip} aria-label={`Wallet ${formatEuro(wallet)}`}><span className={styles.coin}>€</span><b>{formatEuro(wallet).slice(2)}</b></span>
      <button type="button" className={styles.iconButton} onClick={onPhone} aria-label="Your phone"><Smartphone size={18} />{phoneBadge > 0 && <span className={styles.badge}>{phoneBadge}</span>}</button>
      <button type="button" className={styles.iconButton} onClick={onPause} aria-label="Pause"><Pause size={18} /></button>
    </div>
  </header>;
}

/** One current mission in the world; choosing another opens the phone board. */
export function ErrandPill({ pack, state, here, onOpen }: { pack: EpisodePack; state: Episode; here: boolean; onOpen: () => void }) {
  const run = visibleBoard(state).find(r => r.missionId === state.selectedMission);
  const mission = missionFor(pack, run?.missionId);
  return <div className={styles.errands}>
    <button type="button" className={`${styles.surface} ${styles.errandPill}`} onClick={onOpen} aria-label="Today's missions">
      <span className={styles.errandIcon} data-here={here}><MapPin size={16} /></span>
      <span lang={pack.language}>{mission && run ? interpolate(mission.title, run.parameters, state.name) : "Your day"}</span>
      <span className={styles.dots}>{visibleBoard(state).map(r => <i key={r.id} data-done={r.status === "completed"} data-active={r.missionId === state.selectedMission} />)}</span>
    </button>
  </div>;
}

export function MissionBag({ items }: { items: Record<string, number> }) {
  const [open, setOpen] = useState(false);
  const entries = Object.entries(items);
  if (!entries.length) return null;
  return <div className={styles.missionBag}>
    <button type="button" className={`${styles.surface} ${styles.chip}`} onClick={() => setOpen(!open)} aria-label="Your bag" aria-expanded={open}><ShoppingBasket size={16} /> {entries.reduce((n, [, amount]) => n + amount, 0)}</button>
    {open && <ul className={`${styles.surface} ${styles.bagContents}`}>{entries.map(([label, quantity]) => <li key={label}>{label} <small>×{quantity}</small></li>)}</ul>}
  </div>;
}

export function Bag({ items, colors }: { items: ItemId[]; colors: CityTheme["colors"] }) {
  if (!items.length) return null;
  return <div className={`${styles.surface} ${styles.bag}`} aria-label="Your bag">
    {items.map(item => <motion.span key={item} initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 16 }}><ItemIcon colors={colors} item={item} className={styles.bagItem} /></motion.span>)}
  </div>;
}

export { MapControl } from "./world-minimap";

export function Joystick({ controlsRef }: { controlsRef: RefObject<WorldControls> }) {
  const [stick, setStick] = useState({ x: 0, y: 0 });
  function move(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - bounds.left - bounds.width / 2) / (bounds.width / 2), dy = (event.clientY - bounds.top - bounds.height / 2) / (bounds.height / 2);
    const length = Math.max(1, Math.hypot(dx, dy));
    const value = { x: dx / length, y: dy / length };
    setStick(value); controlsRef.current!.stick = Math.hypot(value.x, value.y) > 0.18 ? value : { x: 0, y: 0 };
  }
  function release() { setStick({ x: 0, y: 0 }); controlsRef.current!.stick = { x: 0, y: 0 }; }
  return <div className={styles.joystick} role="application" aria-label="Drag to walk" style={{ "--sx": `${stick.x * 28}px`, "--sy": `${stick.y * 28}px` } as CSSProperties}
    onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); move(event); }} onPointerMove={move} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
    <span />
  </div>;
}

export function ControlsHint({ visible }: { visible: boolean }) {
  return <AnimatePresence>{visible && <motion.div className={styles.controlsHint} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
    <kbd>WASD</kbd> or click to walk · <kbd>E</kbd> to talk
  </motion.div>}</AnimatePresence>;
}

export function PhoneApp({ pack, state, open, onClose, onSelect, onEndDay, onRest }: { pack: EpisodePack; state: Episode; open: boolean; onClose: () => void; onSelect: (id: string) => void; onEndDay: () => void; onRest: () => void }) {
  return <AnimatePresence>{open && <motion.aside className={`${styles.surface} ${styles.phoneApp}`} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} aria-label="Your phone — mission board">
    <div className={styles.sheetHead}><strong>Day {state.day} · {state.timeSlot}</strong><button type="button" className={styles.iconButton} onClick={onClose} aria-label="Put the phone away"><X size={16} /></button></div>
    <ol className={styles.missionBoard}>
      {visibleBoard(state).map(run => {
        const mission = missionFor(pack, run.missionId); if (!mission) return null;
        return <li key={run.id} data-selected={state.selectedMission === mission.id} data-status={run.status}>
          <button type="button" disabled={run.status !== "available"} onClick={() => onSelect(mission.id)} aria-label={`Choose ${interpolate(mission.title, run.parameters, state.name)}`}>
            <span className={styles.missionMeta}>{mission.kind === "story" ? "Story" : mission.kind === "event" ? "Just arrived" : "Around town"} · {pack.places.find(p => p.id === mission.place)?.name}</span>
            <strong lang={pack.language}>{interpolate(mission.title, run.parameters, state.name)}</strong>
            <span>{run.status === "completed" ? <><Check size={12} /> Done</> : run.attempt ? <>Try again · {interpolate(mission.goal, run.parameters, state.name)}</> : interpolate(mission.goal, run.parameters, state.name)}</span>
          </button>
        </li>;
      })}
    </ol>
    <div className={styles.dayActions}><button type="button" onClick={onRest}>Rest a little</button><button type="button" onClick={onEndDay}>End the day</button></div>
  </motion.aside>}</AnimatePresence>;
}

export function useThrottledPosition(position: RefObject<WorldPoint>, active: boolean) {
  const [value, setValue] = useState<WorldPoint>(() => ({ x: 0, y: 0 }));
  useEffect(() => {
    if (!active) return;
    // Half a tile is plenty for the map, the errand pill and arrival checks.
    const read = () => setValue(current => distance(current, position.current!) > 0.5 ? { ...position.current! } : current);
    read();
    const timer = setInterval(read, 180);
    return () => clearInterval(timer);
  }, [active, position]);
  return value;
}

/** Every transient message in the game uses this one shape: an icon and a short line. */
export function Toast({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <motion.div className={`${styles.surface} ${styles.toast}`} initial={{ opacity: 0, y: -12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}
    transition={{ type: "spring", stiffness: 380, damping: 30 }} role="status">
    <span className={styles.toastIcon}>{icon}</span><div className={styles.toastText}>{children}</div>
  </motion.div>;
}
