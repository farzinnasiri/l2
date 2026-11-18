"use client";

import { Profiler, Suspense, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useReducedMotion } from "framer-motion";
import { clearCompanionPoint, placeBeside, type ScreenBounds } from "./scene-framing";
import { CityThemeContext } from "./city-theme";
import { CitySky, CitySurroundings } from "./city-surroundings";
import { WorldKit, BuildingFutureKit } from "./world-kit";
import { ScenePerformance, recordSceneCommit } from "./scene-performance";
import { DistrictFuture } from "./district-future";
import { DistrictRiver } from "./district-river";
import { CameraInput } from "./camera-input";
import { cameraIntent, type CameraIntent } from "./camera-intent";
import { OrbitCamera } from "./orbit-camera";
import { FollowShadows, RenderLifecycle } from "./scene-runtime";
import { L2Companion } from "./l2-companion";
import { SceneChunk, NearbyAnimation, isVisible, SCENE_BUDGET, type ChunkBounds } from "./scene-chunks";
import { Wayfinder } from "./wayfinder";
import { useWorldAccent } from "./use-world-accent";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { BoxGeometry, BufferGeometry, Mesh, WebGLRenderTarget, Color, ConeGeometry, Float32BufferAttribute, MeshStandardMaterial, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type DirectionalLight, type Group, type InstancedMesh } from "three";
import type { EpisodePack } from "../../episode-pack";
import type { CastId, Episode, Place } from "../../model";
import { advancePosition, districtAt, distance, screenDirection, walkable, walkingPath, sceneLayout, type CharacterLook, type NeighborhoodWorld, type WorldBuilding, type WorldPoint, type WorldWalker } from "../../world";
import { Building, Prop, material, type CharacterMotion, type DoorPlacement } from "./pieces";
// 2.5D: illustrated cutouts standing in the 3D world (the owner's chosen blend). The Blender
// CharacterModel remains in the repo with the same props, but isn't loaded.
import { CutoutCharacter as Chibi, preloadCutoutCharacters } from "./characters/cutout-character";
import styles from "../life-game.module.css";

export type WorldControls = { keys: Set<string>; stick: WorldPoint; path: WorldPoint[]; destination: WorldPoint | null };
export type CameraMode = "title" | "explore" | "talk" | "phone" | "postcard";

type SceneProps = {
  pack: EpisodePack; residents: NeighborhoodWorld["residents"]; state: Episode; mode: CameraMode; controlsRef: RefObject<WorldControls>; movementLocked: boolean;
  positionRef: RefObject<WorldPoint>; target: Place | null; nearby: Place | null; interactionLabel: string | null;
  speaker: CastId | null; thinking: boolean; lastReply: string | null; warmth: number; zoom: number;
  onWalk: () => void; onNearby: (place: Place | null) => void; onInteract: (place: Place) => void; onCompanion: () => void;
  snapshotRef: RefObject<(() => string) | null>;
  npcContent: ReactNode; patienceContent: ReactNode; callContent: ReactNode; paused: boolean;
};

const TILE = new BoxGeometry(1, 1, 1);
const COBBLE = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const TUFT = new ConeGeometry(0.05, 0.16, 4);
const tileMaterial = new MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true });
/** Roman travertine paving (art/life/textures/make-paving.mjs). One repeat covers PAVING_REPEAT world units. */
const PAVING_REPEAT = 4;
const pavingTexture = typeof window === "undefined" ? null : (() => {
  const texture = new TextureLoader().load("/life/textures/travertine-paving.png");
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.colorSpace = SRGBColorSpace; texture.anisotropy = 8;
  return texture;
})();
const pavingMaterial = new MeshStandardMaterial({ color: "#ffffff", map: pavingTexture, vertexColors: true, roughness: 0.92 });

/** Paved cells as one textured surface with world-space UVs, so slabs run continuously across tiles. */
function pavingGeometry(cells: { x: number; y: number; tile: string }[], warm: string, plain: string) {
  const positions: number[] = [], uvs: number[] = [], colors: number[] = [], normals: number[] = [];
  const tint = new Color();
  for (const cell of cells) {
    tint.set(cell.tile === ":" ? warm : plain).lerp(new Color("#ffffff"), 0.8);
    const x0 = cell.x - 0.5, x1 = cell.x + 0.5, z0 = cell.y - 0.5, z1 = cell.y + 0.5;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
      positions.push(x, 0.006, z); normals.push(0, 1, 0); uvs.push(x / PAVING_REPEAT, -z / PAVING_REPEAT); colors.push(tint.r, tint.g, tint.b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

function noise(x: number, y: number) { const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return n - Math.floor(n); }
export function doorFor(b: WorldBuilding, entrance?: WorldPoint): DoorPlacement {
  if (entrance && entrance.x >= b.x + b.width && entrance.y < b.y + b.depth) return { face: "side", offset: Math.min(b.depth - 0.5, Math.max(0.5, entrance.y - b.y + 0.5)) };
  if (entrance) return { face: "front", offset: Math.min(b.width - 0.5, Math.max(0.5, entrance.x - b.x + 0.5)) };
  return { face: "front", offset: Math.floor(b.width / 2) + 0.5 };
}

/* ---------- Terrain ---------- */

const Ground = memo(function Ground({ world, bounds }: { world: NeighborhoodWorld; bounds: ChunkBounds }) {
  const base = useRef<InstancedMesh>(null), stones = useRef<InstancedMesh>(null), water = useRef<InstancedMesh>(null), tufts = useRef<InstancedMesh>(null);
  const layout = useMemo(() => {
    const cells = world.tiles.flatMap((row, y) => y < bounds.y || y >= bounds.y + bounds.depth ? [] : [...row].flatMap((tile, x) => x >= bounds.x && x < bounds.x + bounds.width ? [{ x, y, tile }] : []));
    const stoneCells: { x: number; y: number; tile: string; size: number; ox: number; oy: number }[] = [];
    const paved = cells.filter(cell => cell.tile === "=" || cell.tile === ":");
    const grassCells = cells.filter(cell => cell.tile === ".");
    const tuftCells = grassCells.flatMap(cell => noise(cell.x, cell.y) > 0.55 ? [0, 1, 2].map(i => ({ x: cell.x + (noise(cell.x + i, cell.y) - 0.5) * 0.8, y: cell.y + (noise(cell.x, cell.y + i) - 0.5) * 0.8, flower: noise(cell.y + i, cell.x) > 0.82 })) : []);
    return { land: cells.filter(cell => cell.tile !== "~"), stoneCells, paving: pavingGeometry(paved, world.city.colors.warmPaving, world.city.colors.paving), waterCells: world.river ? [] : cells.filter(cell => cell.tile === "~"), tuftCells };
  }, [world, bounds]);
  useLayoutEffect(() => {
    const dummy = new Object3D(), color = new Color();
    layout.land.forEach((cell, i) => {
      dummy.position.set(cell.x, -0.15, cell.y); dummy.scale.set(1, 0.3, 1); dummy.updateMatrix();
      base.current!.setMatrixAt(i, dummy.matrix);
      const grass = cell.tile === "." ? (noise(cell.x * 0.3, cell.y * 0.3) > 0.5 ? world.city.colors.grass : world.city.colors.grassAlt) : world.city.colors.stone;
      base.current!.setColorAt(i, color.set(grass).offsetHSL(0, 0, (noise(cell.x, cell.y) - 0.5) * 0.018));
    });
    layout.stoneCells.forEach((cell, i) => {
      dummy.position.set(cell.x + cell.ox, 0.02, cell.y + cell.oy); dummy.scale.set(cell.size, 0.06, cell.size); dummy.updateMatrix();
      stones.current!.setMatrixAt(i, dummy.matrix);
      stones.current!.setColorAt(i, color.set(cell.tile === ":" ? world.city.colors.warmPaving : world.city.colors.paving).offsetHSL(0, 0, (noise(cell.x * 3 + cell.ox, cell.y * 3 + cell.oy) - 0.5) * 0.15));
    });
    layout.waterCells.forEach((cell, i) => {
      dummy.position.set(cell.x, -0.2, cell.y); dummy.scale.set(1, 0.3, 1); dummy.updateMatrix();
      water.current!.setMatrixAt(i, dummy.matrix);
      water.current!.setColorAt(i, color.set(world.city.colors.water));
    });
    layout.tuftCells.forEach((tuft, i) => {
      dummy.position.set(tuft.x, 0.07, tuft.y); dummy.scale.set(tuft.flower ? 1.4 : 1, tuft.flower ? 0.6 : 1, tuft.flower ? 1.4 : 1); dummy.rotation.y = tuft.x; dummy.updateMatrix();
      tufts.current!.setMatrixAt(i, dummy.matrix);
      tufts.current!.setColorAt(i, color.set(tuft.flower ? (noise(tuft.x, tuft.y) > 0.5 ? world.city.colors.cream : world.city.colors.yellow) : world.city.colors.foliage));
    });
    for (const mesh of [base, stones, water, tufts]) { mesh.current!.instanceMatrix.needsUpdate = true; if (mesh.current!.instanceColor) mesh.current!.instanceColor.needsUpdate = true; }
  }, [layout, world]);
  return <group>
    <instancedMesh ref={base} args={[TILE, tileMaterial, layout.land.length]} receiveShadow />
    <instancedMesh ref={stones} args={[COBBLE, tileMaterial, layout.stoneCells.length]} receiveShadow />
    <mesh geometry={layout.paving} material={pavingMaterial} receiveShadow />
    <instancedMesh ref={water} args={[TILE, tileMaterial, layout.waterCells.length]} />
    <instancedMesh ref={tufts} args={[TUFT, tileMaterial, layout.tuftCells.length]} castShadow={false} />

  </group>;
});

/* ---------- Light and camera ---------- */

function Lights({ warmth, world, positionRef }: { warmth: number; world: NeighborhoodWorld; positionRef: RefObject<WorldPoint> }) {
  const lightRef = useRef<DirectionalLight>(null);
  const sun = useMemo(() => new Color(world.city.colors.sun).lerp(new Color(world.city.colors.sunset), warmth), [warmth, world]);
  return <>
    <hemisphereLight args={[world.city.colors.cream, world.city.colors.foliage, 1.25]} />
    <directionalLight ref={lightRef} position={[30, 26, 22]} intensity={2.4} color={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
      shadow-camera-left={-18} shadow-camera-right={18} shadow-camera-top={18} shadow-camera-bottom={-18} shadow-camera-near={1} shadow-camera-far={55}>
      <object3D attach="target" />
    </directionalLight>
    <FollowShadows lightRef={lightRef} positionRef={positionRef} />
  </>;
}

/** Static scenery does not reconcile on game-clock or ambient-speech updates. */
const StaticCity = memo(function StaticCity({ pack, accent, positionRef }: { pack: EpisodePack; accent: string; positionRef: RefObject<WorldPoint> }) {
  const world = pack.world;
  const chunks = useMemo(() => {
    const result = [];
    for (let y = 0; y < world.tiles.length; y += 16) for (let x = 0; x < world.tiles[0].length; x += 16) {
      const bounds = { x, y, width: Math.min(16, world.tiles[0].length - x), depth: Math.min(16, world.tiles.length - y) };
      const inside = (p: WorldPoint) => p.x >= x && p.x < x + 16 && p.y >= y && p.y < y + 16;
      const buildings = sceneLayout(world).buildings.filter(({ building: b }) => inside({ x: b.x + b.width / 2, y: b.y + b.depth / 2 }));
      const props = world.props.filter(p => inside(p) && p.kind !== "fountain" && p.kind !== "pigeons");
      result.push({ id: `${districtAt(world, { x, y })?.id ?? "city"}:${x}:${y}`, bounds, buildings, props });
    }
    return result;
  }, [world]);
  return <>{chunks.map(chunk => <SceneChunk key={chunk.id} id={chunk.id} bounds={chunk.bounds} positionRef={positionRef}
    coarse={<>{chunk.buildings.map(({ building: b, height }) => <mesh key={b.id} geometry={TILE} material={material(b.wall)} position={[b.x + b.width / 2 - 0.5, height / 2, b.y + b.depth / 2 - 0.5]} scale={[b.width, height, b.depth]} />)}</>}>
    <Ground world={world} bounds={chunk.bounds} />
    {chunk.buildings.map(({ building: b, height }) => <group key={b.id}>
      <group position={[b.x - 0.5, 0, b.y - 0.5]}><Building building={b} door={doorFor(b, pack.places.find(p => p.id === b.place)?.entrance)} /></group>
      <BuildingFutureKit building={b} height={height} world={world} accent={accent} />
    </group>)}
    {chunk.props.map((prop, i) => <Prop key={i} prop={prop} />)}
  </SceneChunk>)}</>;
});

/** Compile every program the city needs once, up front, so turning the camera never stalls on a shader. */
function WarmPrograms() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const hidden: { visible: boolean }[] = [];
      scene.traverse(object => { if (!object.visible && object.name !== "life-source") { hidden.push(object); object.visible = true; } });
      gl.compile(scene, camera);
      // Draw everything once into a 1-pixel target so every buffer and texture is already on the GPU;
      // otherwise the first glimpse of a district (zooming out, turning) uploads it mid-play.
      const culled: Mesh[] = [];
      scene.traverseVisible(object => { if (object instanceof Mesh && object.frustumCulled) { culled.push(object); object.frustumCulled = false; } });
      const target = new WebGLRenderTarget(1, 1), previous = gl.getRenderTarget();
      gl.setRenderTarget(target); gl.render(scene, camera); gl.setRenderTarget(previous); target.dispose();
      culled.forEach(mesh => { mesh.frustumCulled = true; });
      hidden.forEach(object => { object.visible = false; });
    });
    return () => cancelAnimationFrame(frame);
  }, [gl, scene, camera]);
  return null;
}

function Snapshot({ snapshotRef, world }: { snapshotRef: RefObject<(() => string) | null>; world: NeighborhoodWorld }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    // Paint the themed sky before copying the canvas so alpha never becomes black.
    snapshotRef.current = () => {
      gl.render(scene, camera);
      const source = gl.domElement, photo = document.createElement("canvas");
      photo.width = source.width; photo.height = source.height;
      const context = photo.getContext("2d")!;
      const sky = context.createLinearGradient(0, 0, 0, photo.height);
      sky.addColorStop(0, world.city.colors.sky); sky.addColorStop(1, world.city.colors.horizon);
      context.fillStyle = sky; context.fillRect(0, 0, photo.width, photo.height);
      context.drawImage(source, 0, 0);
      return photo.toDataURL("image/jpeg", 0.88);
    };
    return () => { snapshotRef.current = null; };
  }, [gl, scene, camera, snapshotRef, world]);
  return null;
}

/* ---------- People ---------- */

export const PLAYER_SPEED = 3.0;
preloadCutoutCharacters();

type Anchors = Map<string, Vector3>;
type Labels = Map<string, HTMLElement>;

function Player({ pack, controlsRef, cameraRef, locked, positionRef, focusRef, anchorsRef, carrying, accent, onWalk, onNearby }: {
  pack: EpisodePack; controlsRef: RefObject<WorldControls>; cameraRef: RefObject<CameraIntent>; locked: boolean; positionRef: RefObject<WorldPoint>; focusRef: RefObject<WorldPoint | null>;
  anchorsRef: RefObject<Anchors>; carrying: boolean; accent: string; onWalk: () => void; onNearby: (place: Place | null) => void;
}) {
  const group = useRef<Group>(null);
  const wristRef = useRef<Object3D>(null);
  const wristAnchorRef = useRef(new Vector3());
  const callAnchorRef = useRef(new Vector3());
  const motion = useRef<CharacterMotion>({ walking: false, talking: false });
  const heading = useRef(Math.PI / 4);
  const nearby = useRef<Place | null>(null);
  const anchor = useRef(new Vector3());
  const callbacks = useRef({ onWalk, onNearby });
  useEffect(() => { callbacks.current = { onWalk, onNearby }; }, [onWalk, onNearby]);
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), c = controlsRef.current!, current = positionRef.current!;
    // A brisk walk for a 1.15-unit person; the walk clip's stride is authored for this speed.
    let direction = { x: 0, y: 0 }, speed = PLAYER_SPEED * dt;
    if (!locked) {
      const has = (...keys: string[]) => keys.some(key => c.keys.has(key));
      direction = screenDirection(Number(has("d", "arrowright")) - Number(has("a", "arrowleft")) + c.stick.x, Number(has("s", "arrowdown")) - Number(has("w", "arrowup")) + c.stick.y, Math.atan2(camera.matrixWorld.elements[0], -camera.matrixWorld.elements[2]));
      if (direction.x === 0 && direction.y === 0 && c.path.length) {
        const next = c.path[0], remaining = distance(current, next);
        if (remaining < 0.08) c.path.shift();
        if (c.path.length) { const step = c.path[0], r = distance(current, step); direction = { x: (step.x - current.x) / r, y: (step.y - current.y) / r }; speed = Math.min(speed, r); }
        else c.destination = null;
      } else if (direction.x !== 0 || direction.y !== 0) { c.path = []; c.destination = null; }
    }
    const next = direction.x || direction.y ? advancePosition(pack.world, current, { x: direction.x * speed, y: direction.y * speed }) : current;
    const moving = distance(next, current) > 0.0005;
    if (moving) { positionRef.current = next; heading.current = Math.atan2(next.x - current.x, next.y - current.y); }
    else if (focusRef.current && locked) heading.current = Math.atan2(focusRef.current.x - current.x, focusRef.current.y - current.y);
    if (moving && !motion.current.walking) callbacks.current.onWalk();
    if (moving && !cameraRef.current.walking) cameraRef.current.walkingSince = performance.now() / 1000;
    if (!moving) cameraRef.current.recenterAngle = null;
    cameraRef.current.walking = moving; cameraRef.current.heading = heading.current;
    motion.current.walking = moving;
    const p = positionRef.current!;
    anchorsRef.current!.set("player", anchor.current.set(p.x, 1.5, p.y));
    if (group.current) {
      group.current.position.set(p.x, 0, p.y);
      let diff = heading.current - group.current.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      group.current.rotation.y += diff * Math.min(1, dt * 14);
    }
    if (wristRef.current) {
      wristRef.current.updateWorldMatrix(true, false);
      wristRef.current.getWorldPosition(wristAnchorRef.current);
      anchorsRef.current.set("wrist", wristAnchorRef.current);
      anchorsRef.current.set("call", callAnchorRef.current.copy(wristAnchorRef.current));
    }
    const closest = pack.places.map(place => ({ place, d: distance(p, place.entrance) })).filter(entry => entry.d < 1.7).sort((a, b) => a.d - b.d)[0]?.place.id ?? null;
    if (closest !== nearby.current) { nearby.current = closest; callbacks.current.onNearby(closest); }
  });
  return <group ref={group} name="life-player">
    <Chibi castId="player" look={pack.world.player} motionRef={motion} wristRef={wristRef}>
      {carrying && <group position={[0.3, 0.32, 0.06]}>
        <mesh geometry={TILE} material={material(pack.world.city.colors.paper)} scale={[0.14, 0.2, 0.2]} castShadow />
        <mesh geometry={TILE} material={material(pack.world.city.colors.produce)} position={[0, 0.12, 0.03]} scale={[0.08, 0.06, 0.06]} />
        <mesh geometry={TILE} material={material(pack.world.city.colors.foliage)} position={[0, 0.14, -0.05]} scale={[0.06, 0.08, 0.05]} />
      </group>}
    </Chibi>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><ringGeometry args={[0.32, 0.38, 32]} /><meshBasicMaterial color={accent} transparent opacity={0.55} /></mesh>
  </group>;
}

function Resident({ look, at, positionRef, talking }: { look: CharacterLook; at: WorldPoint; positionRef: RefObject<WorldPoint>; talking: boolean }) {
  const group = useRef<Group>(null);
  const motion = useRef<CharacterMotion>({ walking: false, talking });
  useEffect(() => { motion.current.talking = talking; }, [talking]);
  useFrame(({ camera }, delta) => {
    if (!isVisible(group.current)) return;
    const p = positionRef.current!;
    const learnerAngle = Math.atan2(p.x - at.x, p.y - at.y);
    const cameraAngle = Math.atan2(camera.position.x - at.x, camera.position.z - at.y);
    const desired = talking ? Math.atan2(Math.sin(learnerAngle) * 0.35 + Math.sin(cameraAngle) * 0.65, Math.cos(learnerAngle) * 0.35 + Math.cos(cameraAngle) * 0.65)
      : distance(p, at) < 4.5 ? learnerAngle : Math.PI / 4;
    if (group.current) { let diff = desired - group.current.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); group.current.rotation.y += diff * Math.min(1, delta * 5); }
  });
  return <group position={[at.x, 0, at.y]}><group ref={group}><Chibi look={look} motionRef={motion} phase={at.x + at.y} /></group></group>;
}

function routeSampler(route: WorldPoint[]) {
  const loop = [...route, route[0]];
  const lengths = loop.slice(1).map((point, i) => distance(loop[i], point));
  const total = lengths.reduce((a, b) => a + b, 0);
  return (travelled: number) => {
    let s = total ? ((travelled % total) + total) % total : 0;
    for (let i = 0; i < lengths.length; i++) {
      if (lengths[i] && s <= lengths[i]) { const k = s / lengths[i]; return { x: loop[i].x + (loop[i + 1].x - loop[i].x) * k, y: loop[i].y + (loop[i + 1].y - loop[i].y) * k, heading: Math.atan2(loop[i + 1].x - loop[i].x, loop[i + 1].y - loop[i].y) }; }
      s -= lengths[i];
    }
    return { ...route[0], heading: 0 };
  };
}

function Walkers({ world, positionRef, anchorsRef, focusRef }: { world: NeighborhoodWorld; positionRef: RefObject<WorldPoint>; anchorsRef: RefObject<Anchors>; focusRef: RefObject<WorldPoint | null> }) {
  const positionsRef = useRef(new Map<string, WorldPoint>()), activeRef = useRef(new Set<string>());
  useFrame(() => {
    const nearest = [...positionsRef.current].map(([id, point]) => ({ id, distance: distance(point, positionRef.current) }))
      .filter(p => p.distance < SCENE_BUDGET.animationDistance).sort((a, b) => a.distance - b.distance).slice(0, 8);
    activeRef.current = new Set(nearest.map(p => p.id));
  }, -4);
  return <>{world.walkers.map((walker, i) => <Walker key={walker.id} walker={walker} index={i} positionRef={positionRef} anchorsRef={anchorsRef} positionsRef={positionsRef} activeRef={activeRef} focusRef={focusRef} />)}</>;
}

function Walker({ walker, index, positionRef, anchorsRef, positionsRef, activeRef, focusRef }: {
  walker: WorldWalker; index: number; positionRef: RefObject<WorldPoint>; anchorsRef: RefObject<Anchors>;
  positionsRef: RefObject<Map<string, WorldPoint>>; activeRef: RefObject<Set<string>>; focusRef: RefObject<WorldPoint | null>;
}) {
  const group = useRef<Group>(null), sample = useMemo(() => routeSampler(walker.route), [walker.route]);
  const motion = useRef<CharacterMotion>({ walking: true, talking: false });
  const pause = useRef(0), travelled = useRef(index * 7), anchor = useRef(new Vector3()), distantTime = useRef(1);
  useFrame(({ clock }, delta) => {
    const active = activeRef.current.has(walker.id);
    const dt = Math.min(delta, 0.05), before = sample(travelled.current);
    const close = distance(positionRef.current, before) < 1.1;
    // Passers-by never walk through a conversation: within reach of the learner and the person they're
    // talking to, they stop and wait like a bystander would.
    const focus = focusRef.current;
    const talkingNear = focus && distance(positionRef.current, focus) < 5 && (distance(before, focus) < 2.6 || distance(before, positionRef.current) < 2.6);
    if (close || talkingNear) pause.current = 0.6;
    pause.current = Math.max(0, pause.current - dt);
    const rhythm = walker.rhythm;
    const resting = rhythm && (clock.elapsedTime + index * 2.3) % (rhythm.walkSeconds + rhythm.restSeconds) >= rhythm.walkSeconds;
    motion.current.walking = pause.current <= 0 && !resting;
    if (motion.current.walking) travelled.current += walker.speed * dt;
    distantTime.current += delta;
    group.current!.visible = active;
    if (!active && distantTime.current < 0.5) return;
    distantTime.current = 0;
    const point = sample(travelled.current);
    positionsRef.current.set(walker.id, point);
    if (!active) { anchorsRef.current.delete(`walker:${walker.id}`); return; }
    anchorsRef.current.set(`walker:${walker.id}`, anchor.current.set(point.x, 1.42, point.y));
    group.current!.position.set(point.x, 0, point.y);
    const turn = close ? Math.atan2(positionRef.current.x - point.x, positionRef.current.y - point.y) : point.heading;
    let diff = turn - group.current!.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff)); group.current!.rotation.y += diff * Math.min(1, dt * 8);
  });
  useEffect(() => {
    const anchors = anchorsRef.current, positions = positionsRef.current;
    return () => { anchors.delete(`walker:${walker.id}`); positions.delete(walker.id); };
  }, [anchorsRef, walker.id, positionsRef]);
  return <group ref={group} userData={{ animated: true }}><Chibi look={walker.look} motionRef={motion} scale={0.92} phase={index * 2.3} /></group>;
}

/** All spatial UI shares 3D anchors; only this adapter knows about the DOM/camera. */
function Projector({ anchorsRef, labelsRef, beamRef, positionRef, residents, targetSign }: { anchorsRef: RefObject<Anchors>; labelsRef: RefObject<Labels>; beamRef: RefObject<SVGSVGElement | null>; positionRef: RefObject<WorldPoint>; residents: WorldPoint[]; targetSign: string | null }) {
  const v = useRef(new Vector3()), edgeRef = useRef(new Vector3()), headRef = useRef(new Vector3()), feetRef = useRef(new Vector3());
  const dockTopRef = useRef(Infinity);
  const gl = useThree(s => s.gl);
  useLayoutEffect(() => {
    let dock: HTMLElement | null = null;
    const measure = () => { dockTopRef.current = dock ? dock.getBoundingClientRect().top - gl.domElement.getBoundingClientRect().top : Infinity; };
    const resize = new ResizeObserver(measure);
    const connect = () => {
      const next = document.querySelector<HTMLElement>("[data-life-dock]");
      if (next === dock) return;
      if (dock) resize.unobserve(dock);
      dock = next; if (dock) resize.observe(dock); measure();
    };
    const changes = new MutationObserver(connect);
    changes.observe(gl.domElement.closest("main") ?? document.body, { childList: true, subtree: true });
    resize.observe(gl.domElement); connect(); measure();
    window.addEventListener("resize", measure);
    return () => { resize.disconnect(); changes.disconnect(); window.removeEventListener("resize", measure); };
  }, [gl]);
  // Every frame, after the camera moves: anchored UI must never lag the world it points at.
  useFrame(({ camera, size }) => {
    const dockTop = dockTopRef.current;
    const bottom = Math.min(size.height - 16, dockTop - 16);
    const viewport = { left: 12, right: size.width - 12, top: 92, bottom };
    const project = (point: Vector3) => {
      const p = v.current.copy(point).project(camera);
      return { x: (p.x + 1) * size.width / 2, y: (1 - p.y) * size.height / 2, visible: p.z > -1 && p.z < 1 };
    };
    const projectedWidth = (anchor: Vector3, width: number) => {
      const point = project(anchor);
      const edge = edgeRef.current.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(width / 2).add(anchor);
      return Math.abs(project(edge).x - point.x) * 2;
    };
    // Project the whole character, including hair and feet, rather than protecting only an anchor point.
    const characterBounds = (point: WorldPoint): ScreenBounds => {
      const head = headRef.current.set(point.x, 1.3, point.y), top = project(head);
      const feet = project(feetRef.current.set(point.x, 0, point.y));
      const half = projectedWidth(head, 0.76) / 2;
      return { left: top.x - half, right: top.x + half, top: top.y - 6, bottom: feet.y + 6 };
    };
    const player = characterBounds(positionRef.current);
    const characters = [player, ...residents.filter(r => distance(r, positionRef.current) < 5).map(characterBounds)];
    let panel: ScreenBounds | null = null;
    let bubble: ScreenBounds | null = null;
    // Read all DOM dimensions before writes. Speech and the wrist panel get first choice; L2 yields.
    // Speech first, then the learner's reply (which steers around it), the call panel, ambient chatter, signs.
    const priority = (id: string) => id.startsWith("sign:") ? id === targetSign ? 4 : 5 : id.startsWith("walker:") ? 3 : id === "call" ? 1 : id === "player" ? 0.5 : 0;
    const anchorDistance = (id: string) => { const a = anchorsRef.current.get(id); return a ? distance({ x: a.x, y: a.z }, positionRef.current) : Infinity; };
    const entries = [...labelsRef.current].map(([id, element]) => ({ id, element, ...(labelSizes.get(element) ?? { width: 0, height: 0 }) }))
      .sort((a, b) => priority(a.id) - priority(b.id) || anchorDistance(a.id) - anchorDistance(b.id));
    const occupied: ScreenBounds[] = [...characters];
    const overlaps = (a: ScreenBounds, b: ScreenBounds) => a.left < b.right + 8 && a.right > b.left - 8 && a.top < b.bottom + 8 && a.bottom > b.top - 8;
    entries.forEach(({ id, element, width, height }) => {
      const anchor = anchorsRef.current.get(id);
      if (!anchor || (id !== "companion" && (!width || !height)) || distance({ x: anchor.x, y: anchor.z }, positionRef.current) > (id.startsWith("sign:") ? id === targetSign ? 75 : 12 : id.startsWith("walker:") ? 8 : 24)) { setStyle(element, "visibility", "hidden"); return; }
      const point = project(anchor);
      let x = point.x, y = point.y;
      const clamp = element.dataset.clamp === "true";
      let visible = point.visible && (clamp || (x > -size.width * 0.15 && x < size.width * 1.15 && y > -size.height * 0.15 && y < size.height * 1.15));
      if (id.startsWith("patience:") || id.startsWith("npc:")) {
        const haloWidth = projectedWidth(anchor, 0.7), haloHeight = haloWidth * 0.26;
        if (id.startsWith("patience:")) {
          setStyle(element, "--halo-width", `${haloWidth}px`);
          setStyle(element, "--halo-height", `${haloHeight}px`);
          y -= 4;
        } else y -= haloHeight + 26; // Tail ends above the halo, even as the camera changes.
      }
      if (clamp) {
        const availableHeight = Math.max(72, bottom - viewport.top);
        const panelHeight = Math.min(height, availableHeight);
        element.dataset.scroll = height > availableHeight ? "true" : "false";
        setStyle(element.firstElementChild as HTMLElement, "max-height", `${Math.round(availableHeight)}px`);
        x = Math.max(width / 2 + 12, Math.min(size.width - width / 2 - 12, x));
        y = Math.min(bottom, Math.max(viewport.top + panelHeight, y));
        if (id === "call") {
          const right = player.right + 12 + width / 2;
          const preferredX = right + width / 2 <= viewport.right ? right : player.left - 12 - width / 2;
          const rect = placeBeside({ x: preferredX, y: point.y - panelHeight * 0.7 }, width, panelHeight, characters, viewport);
          x = Math.round((rect.left + rect.right) / 2); y = Math.round(rect.bottom);
          panel = { left: x - width / 2, right: x + width / 2, top: y - panelHeight, bottom: y };
        } else {
          setStyle(element, "--bubble-tail-x", `${Math.max(16, Math.min(width - 16, point.x - x + width / 2))}px`);
          if (id.startsWith("npc:")) bubble = { left: x - width / 2, right: x + width / 2, top: y - panelHeight, bottom: y + 10 };
        }
      }
      if (id === "player" && width && height) {
        // The learner's reply sits by their head but never under the other person's bubble.
        const free = placeBeside({ x: point.x, y: point.y - height }, width, height, [...(bubble ? [bubble] : []), ...(panel ? [panel] : []), ...characters.slice(1)], viewport);
        x = (free.left + free.right) / 2; y = free.bottom;
      }
      const rect = { left: x - width / 2, right: x + width / 2, top: y - height, bottom: y };
      if (id.startsWith("sign:") || id.startsWith("walker:")) {
        visible = visible && rect.top > viewport.top && rect.bottom < viewport.bottom && !occupied.some(other => overlaps(rect, other));
      }
      if (visible) occupied.push(rect);
      setStyle(element, "visibility", visible ? "visible" : "hidden");
      setStyle(element, "transform", `translate3d(${Math.round(x * 2) / 2}px, ${Math.round(y * 2) / 2}px, 0)`);
    });
    const beam = beamRef.current, wrist = anchorsRef.current.get("wrist");
    if (beam && wrist && panel) {
      const point = project(wrist), card: ScreenBounds = panel;
      setStyle(beam, "visibility", point.visible ? "visible" : "hidden");
      const line = beam.firstElementChild!;
      setAttribute(line, "x1", String(Math.round(point.x))); setAttribute(line, "y1", String(Math.round(point.y)));
      setAttribute(line, "x2", String(Math.max(card.left, Math.min(card.right, point.x))));
      setAttribute(line, "y2", String(Math.max(card.top + 12, Math.min(card.bottom - 12, point.y))));
    } else if (beam) setStyle(beam, "visibility", "hidden");
  });
  return null;
}

const labelSizes = new WeakMap<HTMLElement, { width: number; height: number }>();
function setStyle(element: HTMLElement | SVGElement, property: string, value: string) {
  if (element.style.getPropertyValue(property) !== value) element.style.setProperty(property, value);
}
function setAttribute(element: Element, property: string, value: string) {
  if (element.getAttribute(property) !== value) element.setAttribute(property, value);
}
function Label({ id, labelsRef, layer = 1, clamp = false, children }: { id: string; labelsRef: RefObject<Labels>; layer?: number; clamp?: boolean; children: ReactNode }) {
  const elementRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = elementRef.current!, child = element.firstElementChild as HTMLElement, labels = labelsRef.current;
    labels.set(id, element);
    const measure = () => { labelSizes.set(element, { width: child.offsetWidth, height: child.offsetHeight }); };
    const resize = new ResizeObserver(measure); resize.observe(child); measure();
    return () => { resize.disconnect(); labelSizes.delete(element); labels.delete(id); };
  }, [id, labelsRef]);
  return <div ref={elementRef} className={styles.label} data-clamp={clamp} data-anchor={id} style={{ zIndex: layer }}><div className={styles.labelInner}>{children}</div></div>;
}

function Companion({ world, positionRef, focusRef, anchorsRef, reducedMotion }: { world: NeighborhoodWorld; positionRef: RefObject<WorldPoint>; focusRef: RefObject<WorldPoint | null>; anchorsRef: RefObject<Anchors>; reducedMotion: boolean }) {
  const atRef = useRef(new Vector3()), targetRef = useRef(new Vector3()), initializedRef = useRef(false);
  const rightRef = useRef(new Vector3()), cameraSideRef = useRef(new Vector3());
  useFrame(({ clock, camera, size }, delta) => {
    const p = positionRef.current;
    const right = rightRef.current.setFromMatrixColumn(camera.matrixWorld, 0);
    const toward = cameraSideRef.current.set(camera.position.x - p.x, 0, camera.position.z - p.y).normalize();
    const focus = focusRef.current;
    const speakerSide = focus ? (focus.x - p.x) * right.x + (focus.y - p.y) * right.z : 1;
    const shoulder = size.width < size.height ? 0.45 : 0.7;
    const side = speakerSide > 0 ? -shoulder : shoulder;
    const goal = clearCompanionPoint(world, { x: p.x + right.x * side + toward.x * 0.65, y: p.y + right.z * side + toward.z * 0.65 });
    targetRef.current.set(goal.x, 1.12 + (reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2) * 0.035), goal.y);
    atRef.current.lerp(targetRef.current, !initializedRef.current || reducedMotion ? 1 : 1 - Math.exp(-delta * 6));
    const clear = clearCompanionPoint(world, { x: atRef.current.x, y: atRef.current.z });
    atRef.current.x = clear.x; atRef.current.z = clear.y;
    initializedRef.current = true;
    anchorsRef.current.set("companion", atRef.current);
  });
  return null;
}

/* ---------- Scene ---------- */

export function PiazzaScene(props: SceneProps) {
  const { pack, state, mode, controlsRef, movementLocked, positionRef, target, nearby, interactionLabel, speaker, thinking, lastReply, warmth, zoom, onInteract, snapshotRef } = props;
  // Parent callbacks change identity on every game tick. The Canvas subtree must never re-render for that,
  // so it receives stable wrappers that always call the latest callback.
  const callbacksRef = useRef({ onWalk: props.onWalk, onNearby: props.onNearby, onCompanion: props.onCompanion });
  useLayoutEffect(() => { callbacksRef.current = { onWalk: props.onWalk, onNearby: props.onNearby, onCompanion: props.onCompanion }; });
  const { onWalk, onNearby, onCompanion } = useMemo(() => ({
    onWalk: () => callbacksRef.current.onWalk(),
    onNearby: (place: Place | null) => callbacksRef.current.onNearby(place),
    onCompanion: () => callbacksRef.current.onCompanion(),
  }), []);
  const world = pack.world;
  // Residents move with the schedule; the city itself never changes identity, so nothing re-bakes.
  const scheduled = props.residents;
  const layout = useMemo(() => sceneLayout({ ...world, residents: scheduled }), [world, scheduled]);
  const accent = useWorldAccent();
  const reducedMotion = Boolean(useReducedMotion()) || props.paused;
  const beamRef = useRef<SVGSVGElement>(null);
  const cameraRef = useRef<CameraIntent>(cameraIntent());
  const perfRef = useRef<HTMLPreElement>(null);
  const center = useMemo(() => new Vector3((world.tiles[0].length - 1) / 2, 0, (world.tiles.length - 1) / 2), [world]);
  const focusRef = useRef<(WorldPoint & { talkDistance?: number }) | null>(null);
  const talkFocusRef = useRef<WorldPoint | null>(null);
  useEffect(() => { talkFocusRef.current = mode === "talk" || mode === "phone" ? focusRef.current ?? positionRef.current : null; });
  const anchorsRef = useRef<Anchors>(new Map());
  const labelsRef = useRef<Labels>(new Map());
  const [chatter, setChatter] = useState<Record<string, number | null>>({});
  const [translated, setTranslated] = useState<string | null>(null);
  const placeOf = useCallback((id: Place) => pack.places.find(place => place.id === id)!, [pack.places]);
  const company = state.company === "accepted" || state.encounter?.beat === "company";
  const residents = useMemo(() => scheduled.filter(r => r.visible === "always" || (r.visible === "parcelHome" && state.parcel === "home") || (r.visible === "companyAccepted" && company)), [scheduled, state.parcel, company]);
  const speakerAt = speaker ? residents.find(r => r.role === speaker) : null;
  const targetPlace = target ? placeOf(target) : null;
  const nearbyResident = nearby ? residents.find(r => distance(r, placeOf(nearby).entrance) < 2.5) : null;
  const exploring = mode === "explore";

  useEffect(() => {
    const placeEntrance = state.place ? pack.places.find(place => place.id === state.place)?.entrance ?? null : null;
    focusRef.current = speakerAt && distance(speakerAt, positionRef.current!) < 5 ? speakerAt : placeEntrance;
  }, [speakerAt, state.place, pack.places, positionRef]);

  // Fixed anchors: signs, residents and the interaction prompt.
  useEffect(() => {
    const anchors = anchorsRef.current;
    for (const { building: b, signAnchor: a } of layout.buildings) if (b.sign) anchors.set(`sign:${b.id}`, new Vector3(a.x, a.y, a.z));
    for (const l of world.landmarks) if (l.sign) anchors.set(`sign:landmark:${l.id}`, new Vector3(l.x + l.width / 2 - 0.5, l.height - 0.5, l.y + l.depth - 0.5));
    for (const r of layout.residents) {
      anchors.set(`npc:${r.role}`, new Vector3(r.anchor.x, 1.19, r.anchor.z));
      anchors.set(`patience:${r.role}`, new Vector3(r.x, 1.19, r.y));
    }
  }, [layout, world]);
  useEffect(() => {
    const anchors = anchorsRef.current;
    if (!nearby) { anchors.delete("interact"); return; }
    const at = nearbyResident ?? placeOf(nearby).entrance;
    anchors.set("interact", new Vector3(at.x, nearbyResident ? 1.95 : 1.3, at.y));
  });

  // Slow, cheap reads for who is close enough to show a name or overhear a passer-by.
  useEffect(() => {
    if (mode === "title" || mode === "postcard" || props.paused) return;
    const started = performance.now();
    const timer = setInterval(() => {
      if (document.hidden) return;
      const p = positionRef.current!;
      const t = (performance.now() - started) / 1000;
      setChatter(current => {
        const next: Record<string, number | null> = {};
        world.walkers.forEach((walker, i) => {
          const anchor = anchorsRef.current.get(`walker:${walker.id}`);
          const phase = t + i * 7;
          const near = anchor ? distance(p, { x: anchor.x, y: anchor.z }) < 7 : false;
          next[walker.id] = near && phase % 21 < 3.5 ? Math.floor(phase / 21) % walker.lines.length : null;
        });
        return world.walkers.every(w => current[w.id] === next[w.id]) ? current : next;
      });
    }, 250);
    return () => clearInterval(timer);
  }, [mode, positionRef, world.walkers, props.paused]);

  const walkTo = useCallback((point: WorldPoint) => {
    if (movementLocked) return;
    let goal = { x: Math.round(point.x), y: Math.round(point.y) };
    if (!walkable(world, goal)) {
      const options = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: goal.x + dx, y: goal.y + dy })).filter(p => walkable(world, p));
      if (!options.length) return;
      goal = options.sort((a, b) => distance(a, point) - distance(b, point))[0];
    }
    const route = walkingPath(world, positionRef.current!, goal);
    controlsRef.current!.path = route.length ? [...route.slice(0, -1), walkable(world, point) ? point : goal] : [];
    controlsRef.current!.destination = route.length ? goal : null;
  }, [movementLocked, world, controlsRef, positionRef]);
  const walkToPlace = useCallback((place: Place) => walkTo(placeOf(place).entrance), [walkTo, placeOf]);

  const canvas = useMemo(() => <Canvas shadows="soft" flat dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: false, alpha: true }} camera={{ fov: 30, near: 0.5, far: 300, position: [60, 50, 60] }} className={styles.canvas}>
      <Profiler id="life-scene" onRender={recordSceneCommit}>
      <ScenePerformance overlayRef={perfRef} positionRef={positionRef} cameraRef={cameraRef} controlsRef={controlsRef} world={world} mode={mode} />
      <RenderLifecycle paused={props.paused} postcard={mode === "postcard"} />
      <CameraInput intentRef={cameraRef} enabled={mode === "explore" && !props.paused} reducedMotion={reducedMotion} />
      <CityThemeContext.Provider value={world.city}>
      <Lights warmth={warmth} world={world} positionRef={positionRef} />
      <OrbitCamera intentRef={cameraRef} mode={mode} positionRef={positionRef} focusRef={focusRef} zoom={zoom} center={center} world={world} />
      <Snapshot snapshotRef={snapshotRef} world={world} />
      <WarmPrograms />
      <CitySky world={world} />
      <fog attach="fog" args={[world.city.colors.horizon, 28, 85]} />
      <CitySurroundings world={world} />
      <StaticCity pack={pack} accent={accent} positionRef={positionRef} />
      <mesh position={[center.x, 0.001, center.z]} rotation={[-Math.PI / 2, 0, 0]} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); if (cameraRef.current.tap) walkTo({ x: event.point.x, y: event.point.z }); }}>
        <planeGeometry args={[world.tiles[0].length, world.tiles.length]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {layout.buildings.filter(({ building: b }) => b.place).map(({ building: b, height }) => <mesh key={b.id}
        position={[b.x + b.width / 2 - 0.5, height / 2, b.y + b.depth / 2 - 0.5]}
        onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); if (cameraRef.current.tap && b.place) walkToPlace(b.place); }}>
        <boxGeometry args={[b.width, height, b.depth]} /><meshBasicMaterial visible={false} />
      </mesh>)}
      <WorldKit world={world} accent={accent} reducedMotion={reducedMotion} />
      <DistrictFuture world={world} accent={accent} reducedMotion={reducedMotion} positionRef={positionRef} />
      <DistrictRiver world={world} reducedMotion={reducedMotion} positionRef={positionRef} />
      {world.props.filter(p => p.kind === "fountain" || p.kind === "pigeons").map((prop, i) => <NearbyAnimation key={i} at={prop} positionRef={positionRef}><group name="static-scenery"><Prop prop={prop} /></group></NearbyAnimation>)}
      {residents.map(r => <NearbyAnimation key={r.role} at={r} positionRef={positionRef}><group key={r.role} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); const place = pack.places.find(p => distance(p.entrance, r) < 2.5); if (place && cameraRef.current.tap) walkToPlace(place.id); }}>
        <Resident look={pack.cast[r.role].look} at={r} positionRef={positionRef} talking={speaker === r.role && !thinking} />
      </group></NearbyAnimation>)}
      {mode !== "title" && mode !== "postcard" && <Walkers world={world} positionRef={positionRef} anchorsRef={anchorsRef} focusRef={talkFocusRef} />}
      {mode !== "title" && <Player pack={pack} cameraRef={cameraRef} controlsRef={controlsRef} locked={movementLocked} positionRef={positionRef} focusRef={focusRef} anchorsRef={anchorsRef}
        accent={accent} carrying={state.items.length > 0} onWalk={onWalk} onNearby={onNearby} />}
      {exploring && <Wayfinder world={world} positionRef={positionRef} controlsRef={controlsRef} target={targetPlace?.entrance ?? null} accent={accent} reducedMotion={reducedMotion} />}
      {mode !== "title" && mode !== "postcard" && <Companion world={world} positionRef={positionRef} focusRef={focusRef} anchorsRef={anchorsRef} reducedMotion={reducedMotion} />}
      {mode !== "title" && mode !== "postcard" && <Suspense fallback={null}><L2Companion anchorsRef={anchorsRef} reducedMotion={reducedMotion} onTap={onCompanion}
        expression={thinking ? "thinking" : state.phase === "resolved" ? "happy" : "neutral"} /></Suspense>}
      <Projector anchorsRef={anchorsRef} labelsRef={labelsRef} beamRef={beamRef} positionRef={positionRef} residents={residents} targetSign={targetPlace ? `sign:${world.buildings.find(b => b.place === targetPlace.id)?.id}` : null} />
      </CityThemeContext.Provider>
      </Profiler>
    </Canvas>, [mode, world, controlsRef, positionRef, props.paused, warmth, zoom, center, snapshotRef, pack, accent, reducedMotion, layout, residents, speaker, thinking, movementLocked, state.items.length, state.phase, onWalk, onNearby, onCompanion, exploring, targetPlace, walkTo, walkToPlace]);

  return <div className={styles.sceneRoot} style={{ touchAction: "none" }}>
    {canvas}
    {process.env.NODE_ENV !== "production" && <pre ref={perfRef} hidden style={{ position: "absolute", top: 84, right: 12, zIndex: 20, pointerEvents: "none", padding: 8, color: "var(--foreground)", background: "var(--background)", fontSize: 11 }} />}

    <div className={styles.labelLayer} data-mode={mode}>
      <svg ref={beamRef} className={styles.callBeam} aria-hidden="true"><line /></svg>
      {props.callContent && <Label id="call" labelsRef={labelsRef} layer={5} clamp>{props.callContent}</Label>}
      {world.buildings.filter(b => b.sign && b.place).map(b => <Label key={b.id} id={`sign:${b.id}`} labelsRef={labelsRef}>
        <span className={styles.sign} data-hologram={b.hologram} style={b.hologram ? undefined : { background: world.city.colors.wood, color: world.city.colors.cream }} data-place={Boolean(b.place)} data-hidden={mode !== "explore" && mode !== "phone"}>{b.sign}</span>
      </Label>)}
      {world.landmarks.filter(l => l.sign).map(l => <Label key={l.id} id={`sign:landmark:${l.id}`} labelsRef={labelsRef}>
        <span className={styles.sign} data-hologram="true" data-hidden={mode !== "explore" && mode !== "phone"} lang={pack.language}>{l.sign}</span>
      </Label>)}
      {mode === "talk" && speaker && <Label id={`patience:${speaker}`} labelsRef={labelsRef} layer={3}>{props.patienceContent}</Label>}
      {mode === "talk" && speaker && <Label id={`npc:${speaker}`} labelsRef={labelsRef} layer={4} clamp>{props.npcContent}</Label>}
      {mode !== "title" && mode !== "postcard" && world.walkers.map(walker => {
        const line = chatter[walker.id];
        const english = translated === walker.id;
        return <Label key={walker.id} id={`walker:${walker.id}`} labelsRef={labelsRef} layer={2}>
          {line !== null && line !== undefined && exploring && <button type="button" className={`${styles.bubble} ${styles.bubbleAmbient}`} onClick={() => setTranslated(english ? null : walker.id)} lang={english ? "en" : pack.language} title="Tap for English">
            {english ? walker.lines[line].translation : walker.lines[line].text}
          </button>}
        </Label>;
      })}
      <Label id="player" labelsRef={labelsRef} layer={3}>
        {mode === "talk" && lastReply && <div key={lastReply} className={`${styles.bubble} ${styles.bubbleMine}`} lang={pack.language}>{lastReply}</div>}
      </Label>
      <Label id="interact" labelsRef={labelsRef} layer={4}>
        {exploring && nearby && interactionLabel && !movementLocked && <button type="button" className={styles.interact} onClick={() => onInteract(nearby)} lang={pack.language}><kbd>E</kbd>{interactionLabel}</button>}
      </Label>
    </div>
  </div>;
}
