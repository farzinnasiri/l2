"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
import { L2Face } from "@/platform/sensory/l2-face/l2-face";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import type { Id } from "../../../../convex/_generated/dataModel";
import { missionFor, type EpisodePack } from "../episode-pack";
import type { Place } from "../model";
import { distance, walkingPath, type WorldPoint } from "../world";
import { episodePackForLanguage, defaultEpisodePack } from "../packs";
import { ProductionAssistanceServicesContext } from "@/domains/coaching/client/use-production-assistance";
import { NpcSpeech, NpcPatience } from "./npc-speech";
import { useLifeEpisode } from "../client/use-life-episode";
import { mockEpisodeServices, type EpisodeServices } from "../client/mock-services";
import { scheduledResidents } from "../client/scheduled-residents";
import { useRealEpisodeServices } from "../client/use-real-services";
import type { CameraMode, WorldControls } from "./scene/piazza-scene";
import { MissionBag, ControlsHint, ErrandPill, Joystick, MapControl, PhoneApp, Toast, TopBar, useThrottledPosition, walletFor } from "./game-hud";
import { DialoguePanel } from "./dialogue-panel";
import { PhoneCall } from "./phone-call";
import { PauseMenu, Postcard, TitleScreen } from "./game-overlays";
import { ShoppingBasket, Smartphone } from "lucide-react";
import styles from "./life-game.module.css";

const PiazzaScene = dynamic(() => import("./scene/piazza-scene").then(m => m.PiazzaScene), { ssr: false, loading: () => <div className={styles.sceneLoading}><L2Face size="dock" expression="thinking" /></div> });

const subscribeLocation = () => () => {};

export function LifeEpisodeScreen() {
  const { user } = useAuth();
  const { profile, learningProfileId } = useLanguage();
  const mock = useSyncExternalStore(subscribeLocation, () => new URLSearchParams(window.location.search).get("mock") === "1", () => null);
  const pack = (profile && episodePackForLanguage(profile.learningLanguage)) || defaultEpisodePack;
  const services = useRealEpisodeServices(learningProfileId ?? null, pack);
  const defaultName = user?.displayName && !user.displayName.includes("@") ? user.displayName.split(" ")[0] : "";
  if (mock === null) return null;
  if (!mock && (!learningProfileId || profile?.learningLanguage !== pack.language)) return <div className={styles.sceneLoading}>Choose an Italian Learning Profile to start a saved day.</div>;
  return <LifeGame key={`${mock ? "mock" : learningProfileId}:${pack.id}`} pack={pack} services={mock ? mockEpisodeServices : services} learningProfileId={learningProfileId ?? null} proficiency={profile?.proficiencyLevel ?? 2} defaultName={defaultName} />;
}

function formatClock(minutes: number) { return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`; }

type ToastMessage = { key: number; icon: ReactNode; body: ReactNode; ms: number };

function LifeGame({ pack, services, learningProfileId, proficiency, defaultName }: { pack: EpisodePack; services: EpisodeServices; learningProfileId: Id<"learningProfiles"> | null; proficiency: number; defaultName: string }) {
  const viewportRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const fit = () => {
      const root = viewportRef.current;
      if (!root) return;
      root.style.setProperty("--life-viewport-height", `${viewport.height}px`);
      root.style.setProperty("--life-viewport-top", `${viewport.offsetTop}px`);
    };
    fit(); viewport.addEventListener("resize", fit); viewport.addEventListener("scroll", fit);
    return () => { viewport.removeEventListener("resize", fit); viewport.removeEventListener("scroll", fit); };
  }, []);
  const game = useLifeEpisode(pack, services, proficiency);
  const { state, dispatch } = game;
  const residents = useMemo(() => scheduledResidents(pack, state.timeSlot, state.encounter?.missionId), [pack, state.timeSlot, state.encounter?.missionId]);
  const controls = useRef<WorldControls>({ keys: new Set(), stick: { x: 0, y: 0 }, path: [], destination: null });
  const position = useRef<WorldPoint>(pack.world.spawn);
  const restoredPosition = useRef(false);
  const snapshot = useRef<(() => string) | null>(null);
  const [nearby, setNearby] = useState<Place | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [phoneSeen, setPhoneSeen] = useState(false);
  const [moved, setMoved] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [touch, setTouch] = useState(false);

  const ready = state.timeSlot !== "morning";
  const exploring = state.phase === "exploring";
  const inEncounter = state.phase === "encounter" || state.phase === "resolved";
  const call = inEncounter && missionFor(pack, state.encounter?.missionId)?.kind === "event";
  const showPhone = state.phase === "ringing" || call;
  const movementLocked = !exploring || game.paused || game.loading || game.needsReload || phoneOpen;
  const mode: CameraMode = state.phase === "intro" ? "title" : state.phase === "postcard" ? "postcard" : call || state.phase === "ringing" ? "phone" : inEncounter ? "talk" : "explore";
  const target: Place | null = exploring ? missionFor(pack, state.selectedMission)?.place ?? null : null;
  const player = useThrottledPosition(position, exploring);
  useEffect(() => {
    if (!exploring) return;
    const timer = setTimeout(() => dispatch({ type: "stopped" }), 400);
    return () => clearTimeout(timer);
  }, [player.x, player.y, exploring, dispatch]);
  const targetEntrance = target ? pack.places.find(p => p.id === target)?.entrance ?? null : null;
  const minutes = (state.timeSlot === "morning" ? 9 * 60 : state.timeSlot === "afternoon" ? 14 * 60 : 19 * 60) + Math.min(59, Math.floor(state.elapsedMs / 60000));
  const clock = formatClock(minutes);
  const speaker = inEncounter && state.encounter ? state.encounter.prompt.speaker === "learner" ? null : state.encounter.prompt.speaker : null;
  const show = useCallback((message: Omit<ToastMessage, "key">) => setToast({ ...message, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(current => current?.key === toast.key ? null : current), toast.ms);
    return () => clearTimeout(t);
  }, [toast]);

  // Touch controls follow the last input: phones start with them, touch laptops switch on first tap.
  useEffect(() => {
    const t = setTimeout(() => setTouch(window.matchMedia("(pointer: coarse)").matches), 0);
    const input = (event: PointerEvent) => setTouch(event.pointerType === "touch");
    window.addEventListener("pointerdown", input, { capture: true });
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", input, { capture: true }); };
  }, []);

  // New items, notices and language notes all arrive as the same small toast.
  const bagKey = JSON.stringify(state.bag);
  const previousBag = useRef("");
  useEffect(() => {
    const old = previousBag.current; previousBag.current = bagKey;
    if (!old || old === bagKey || bagKey === "{}") return;
    const t = setTimeout(() => show({ icon: <ShoppingBasket size={18} />, body: "In your bag. Take a look.", ms: 2600 }), 300);
    return () => clearTimeout(t);
  }, [bagKey, show]);
  useEffect(() => {
    if (!state.notice || state.phase === "intro" || state.notice === pack.notices.start) return;
    const t = setTimeout(() => show({ icon: <L2Face size="dock" expression="neutral" />, body: state.notice, ms: 4500 }), 0);
    return () => clearTimeout(t);
  }, [state.notice, state.phase, show, pack.notices.start]);
  const noteCount = useRef(0);
  const notes = state.notes.length, latestNote = state.notes.at(-1);
  useEffect(() => {
    if (notes <= noteCount.current) { noteCount.current = notes; return; }
    noteCount.current = notes;
    const note = latestNote!;
    const t = setTimeout(() => show({ icon: <L2Face size="dock" expression="winking" />, body: <b lang={pack.language}>{note.better}</b>, ms: 6000 }), 0);
    return () => clearTimeout(t);
  }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps -- show each new note once

  // 12:30 arrives as a short scene change, once.
  useEffect(() => { position.current = pack.world.spawn; controls.current.path = []; }, [state.day, pack.world.spawn]);
  useEffect(() => {
    if (game.loading || restoredPosition.current) return;
    restoredPosition.current = true;
    if (state.encounter) position.current = pack.places.find(place => place.id === state.place)?.entrance ?? pack.world.spawn;
  }, [game.loading, state.encounter, state.place, pack.places, pack.world.spawn]);

  useEffect(() => {
    if (state.phase !== "postcard") return;
    const t = setTimeout(() => setPhoto(snapshot.current?.() ?? null), 1400);
    return () => clearTimeout(t);
  }, [state.phase]);

  const interact = useCallback((place: Place) => {
    controls.current.path = []; controls.current.destination = null;
    dispatch({ type: "interact", place });
  }, [dispatch]);
  const onWalk = useCallback(() => { setMoved(true); dispatch({ type: "walked" }); }, [dispatch]);
  // Tapping L2: while exploring it opens today's board; in a conversation it offers help.
  const help = game.help;
  const onCompanion = useCallback(() => { if (inEncounter) help(); else if (exploring) setPhoneOpen(true); }, [inEncounter, exploring, help]);

  useEffect(() => {
    const keys = controls.current.keys;
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const typing = event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable=true]");
      if (key === "escape" && state.phase !== "intro" && state.phase !== "postcard") { if (game.paused) game.resume(); else game.pause(); return; }
      if (typing || event.defaultPrevented) return;
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) { if (!movementLocked) { event.preventDefault(); keys.add(key); } return; }
      if ((key === "e" || key === " " || key === "enter") && !event.repeat && exploring && nearby && !game.paused) { event.preventDefault(); interact(nearby); }
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    const clear = () => keys.clear();
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", clear);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", clear); };
  }, [movementLocked, exploring, nearby, interact, game, state.phase]);
  useEffect(() => { if (movementLocked) { controls.current.keys.clear(); controls.current.stick = { x: 0, y: 0 }; controls.current.path = []; controls.current.destination = null; } }, [movementLocked]);

  const travel = useCallback((place: Place) => {
    const entrance = pack.places.find(p => p.id === place)?.entrance;
    if (!entrance) return;
    controls.current.path = walkingPath(pack.world, position.current, entrance);
    controls.current.destination = controls.current.path.length ? entrance : null;
  }, [pack]);

  return <ProductionAssistanceServicesContext.Provider value={services.assistance(pack, state)}><main ref={viewportRef} className={styles.game} data-mode={mode} data-touch={touch}>
    <div className={styles.sky} data-noon={ready} style={{ background: `linear-gradient(180deg, ${pack.world.city.colors.sky}, ${pack.world.city.colors.horizon})` }} />
    <PiazzaScene pack={pack} residents={residents} state={state} mode={mode} controlsRef={controls} movementLocked={movementLocked} positionRef={position} target={target} nearby={nearby}
      interactionLabel={nearby ? state.board.some(r => r.status === "available" && missionFor(pack, r.missionId)?.place === nearby) ? `Talk to ${pack.cast[missionFor(pack, state.board.find(r => r.status === "available" && missionFor(pack, r.missionId)?.place === nearby)!.missionId)!.characterId].name}` : pack.places.find(p => p.id === nearby)?.name ?? "Look around" : null} speaker={speaker} thinking={game.busy} lastReply={game.lastReply?.text ?? null}
      warmth={ready ? 1 : 0.25} zoom={1} onWalk={onWalk} onNearby={setNearby} onInteract={interact} onCompanion={onCompanion} snapshotRef={snapshot} paused={game.paused}
      patienceContent={inEncounter && state.encounter && !call ? <NpcPatience game={game} pack={pack} /> : null}
      npcContent={inEncounter && state.encounter && !call ? <NpcSpeech key={state.encounter.prompt.text} game={game} pack={pack} /> : null}
      callContent={showPhone ? <PhoneCall key={`phone-${state.attempt}`} game={game} pack={pack} /> : null} />

    <AnimatePresence>{state.phase === "intro" && <TitleScreen key="title" disabled={game.loading} pack={pack} defaultName={defaultName} onStart={game.start} />}</AnimatePresence>

    {state.phase !== "intro" && state.phase !== "postcard" && <>
      <TopBar day={state.day} pack={pack} clock={clock} wallet={walletFor(state)} onPause={game.pause}
        phoneBadge={phoneSeen ? 0 : state.board.length} onPhone={() => { setPhoneOpen(v => !v); setPhoneSeen(true); }} />
      {exploring && <>
        <div className={styles.topLeft}><ErrandPill pack={pack} state={state} onOpen={() => setPhoneOpen(true)} here={Boolean(targetEntrance && distance(player, targetEntrance) < 1.8)} /></div>
        <div className={styles.bottomLeft}>{touch ? <Joystick controlsRef={controls} /> : <MapControl pack={pack} position={player} target={target} controlsRef={controls} onTravel={travel} disabled={movementLocked} />}</div>
        <div className={styles.bottomRight}>
          {touch && <MapControl pack={pack} position={player} target={target} controlsRef={controls} onTravel={travel} disabled={movementLocked} />}
          <MissionBag items={state.bag} />
          {touch && nearby && <button type="button" className={styles.actionButton} onClick={() => interact(nearby)} lang={pack.language}>Talk</button>}
        </div>
        <ControlsHint visible={!moved && !touch} />
      </>}
      <PhoneApp pack={pack} state={state} open={phoneOpen && exploring} onClose={() => setPhoneOpen(false)}
        onSelect={id => { dispatch({ type: "select_mission", missionId: id }); setPhoneOpen(false); const mission = missionFor(pack, id); if (mission) travel(mission.place); }}
        onRest={() => dispatch({ type: "rest" })} onEndDay={() => { dispatch({ type: "end_day" }); setPhoneOpen(false); }} />
      {state.pendingEvent && state.phase === "exploring" && <div className={`${styles.surface} ${styles.eventCard}`} role="status"><Smartphone size={18} /><span lang={pack.language}>{pack.game?.events.find(e => e.id === state.pendingEvent)?.text}</span><button type="button" onClick={() => dispatch({ type: "accept_event" })}>Take a look</button><button type="button" onClick={() => dispatch({ type: "dismiss_event" })}>Later</button></div>}
      <span className={styles.saveStatus} role="status">{services.mode === "mock" ? "Offline rehearsal" : game.needsReload ? "Reload needed" : game.saving ? "Saving…" : ""}</span>

    </>}

    {game.error && !inEncounter && <div className={`${styles.surface} ${styles.saveError}`} role="alert"><p>{game.error}</p>{game.needsReload && <button type="button" className={styles.ghostButton} onClick={game.reload}>Reload saved day</button>}</div>}
    <AnimatePresence>{toast && !showPhone && state.phase !== "intro" && state.phase !== "postcard" && <Toast key={toast.key} icon={toast.icon}>{toast.body}</Toast>}</AnimatePresence>
    <AnimatePresence>{inEncounter && state.encounter && <DialoguePanel key={`${state.encounter.id}-${state.attempt}`} game={game} pack={pack} learningProfileId={learningProfileId} />}</AnimatePresence>
    {state.phase === "postcard" && <Postcard game={game} pack={pack} photo={photo} />}
    <PauseMenu game={game} />
  </main></ProductionAssistanceServicesContext.Provider>;
}
