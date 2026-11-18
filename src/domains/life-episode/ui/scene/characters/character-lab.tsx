"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Object3D } from "three";
import { Button } from "@/components/ui/button";
import { CAST_IDS, CHARACTER_ACTIONS, CharacterModel, preloadCharacters, type CastId, type CharacterAction } from "./character-model";
import { CutoutCharacter, preloadCutoutCharacters } from "./cutout-character";
import { WristProjection } from "./wrist-projection";
import styles from "./character-lab.module.css";

type Stats = { calls: number; triangles: number; geometries: number };
function Inspection({ onStats, count }: { onStats: (stats: Stats) => void; count: number }) {
  const { camera, gl } = useThree();
  const last = useRef(0);
  useEffect(() => {
    camera.position.set(1.8, 1.6, count > 1 ? Math.max(4.8, count * .75) : 2.5);
    const controls = new OrbitControls(camera, gl.domElement);
    controls.target.set(0, .65, 0); controls.minDistance = .8; controls.maxDistance = 10; controls.update();
    return () => controls.dispose();
  }, [camera, gl, count]);
  useFrame(({ clock }) => {
    if (clock.elapsedTime - last.current < .5) return;
    last.current = clock.elapsedTime;
    onStats({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries });
  });
  return null;
}
function LabCharacter({ id, action, paused, reduced, projecting, phase, cutouts }: { id: CastId; action: CharacterAction; paused: boolean; reduced: boolean; projecting: boolean; phase: number; cutouts: boolean }) {
  const wrist = useRef<Object3D>(null);
  const Character = cutouts ? CutoutCharacter : CharacterModel;
  return <>
    <Character castId={id} action={projecting && id === "player" ? "wrist_check" : action} phase={phase} paused={paused} reducedMotion={reduced} wristRef={wrist} />
    {id === "player" && <WristProjection projecting={projecting} wristRef={wrist} paused={paused} reducedMotion={reduced} />}
  </>;
}

export function CharacterLab() {
  const [cast, setCast] = useState<CastId | "all">("all");
  const [action, setAction] = useState<CharacterAction>("idle");
  const [dark, setDark] = useState(false), [paused, setPaused] = useState(false), [reduced, setReduced] = useState(false), [shadows, setShadows] = useState(false), [projecting, setProjecting] = useState(false);
  const [cutouts, setCutouts] = useState(true);
  const [replay, setReplay] = useState(0);
  const [stats, setStats] = useState<Stats>({ calls: 0, triangles: 0, geometries: 0 });
  useEffect(() => { preloadCutoutCharacters(); }, []);
  const people = cast === "all" ? CAST_IDS : [cast];
  return <main className={styles.lab}>
    <header className={styles.controls}>
      <h1>Life character lab</h1>
      <label><input type="checkbox" checked={cutouts} onChange={event => { setCutouts(event.target.checked); if (!event.target.checked) preloadCharacters(); }} /> Illustrated cutouts</label>
      <label>Cast <select value={cast} onChange={event => setCast(event.target.value as CastId | "all")}><option value="all">All cast</option>{CAST_IDS.map(id => <option key={id}>{id}</option>)}</select></label>
      <label>Action <select value={action} onChange={event => { setAction(event.target.value as CharacterAction); setReplay(value => value + 1); }}>{CHARACTER_ACTIONS.map(name => <option key={name}>{name}</option>)}</select></label>
      <Button variant="outline" onClick={() => setReplay(value => value + 1)}>Replay</Button>
      <Button variant="outline" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</Button>
      <label><input type="checkbox" checked={dark} onChange={event => setDark(event.target.checked)} /> Dark background</label>
      <label><input type="checkbox" checked={reduced} onChange={event => setReduced(event.target.checked)} /> Reduced motion</label>
      <label><input type="checkbox" checked={shadows} onChange={event => setShadows(event.target.checked)} /> Shadows</label>
      <label><input type="checkbox" checked={projecting} onChange={event => setProjecting(event.target.checked)} /> Wrist projection</label>
      <output data-testid="renderer-stats">{stats.calls} calls · {stats.triangles.toLocaleString()} triangles · {stats.geometries} geometries</output>
    </header>
    <div className={styles.viewport}>
      <Canvas shadows={shadows} dpr={1} camera={{ position: [1.8, 1.6, cast === "all" ? 9 : 2.5], fov: 35 }}>
        <color attach="background" args={[dark ? "#1c2630" : "#eee3ca"]} />
        <hemisphereLight args={["#e4f1ff", "#8e624a", 2.2]} />
        <directionalLight position={[-3, 5, 4]} intensity={2.5} castShadow={shadows} shadow-mapSize={[1024, 1024]} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-normalBias={.02} />
        <Suspense fallback={null}>{people.map((id, index) => <group key={`${id}-${action}-${replay}-${cutouts}`} position={[(index - (people.length - 1) / 2) * .62, 0, 0]}><LabCharacter id={id} action={action} phase={index * .7} paused={paused} reduced={reduced} projecting={projecting} cutouts={cutouts} /></group>)}</Suspense>
        {shadows && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -.004, 0]} receiveShadow><planeGeometry args={[20, 20]} /><shadowMaterial transparent opacity={.2} /></mesh>}
        <Inspection onStats={setStats} count={people.length} />
      </Canvas>
    </div>
    <p className={styles.note}>Drag to orbit, scroll to zoom. Paper mode uses a two-frame walk, breathing and a speaking bounce. Disable Illustrated cutouts to inspect the GLB fallback. Calls include the optional floor and shadow pass. Isolate one cast member with shadows off to measure its color submissions.</p>
  </main>;
}
