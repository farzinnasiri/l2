"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { Mesh } from "three";
import { useEffect, useRef, type RefObject } from "react";
import type { NeighborhoodWorld, WorldPoint } from "../../world";
import { ORBIT, type CameraIntent } from "./camera-intent";
import type { CameraMode, WorldControls } from "./piazza-scene";
import { SCENE_BUDGET } from "./scene-chunks";

const measurements = { commits: 0, frames: 0, samples: [] as Record<string, unknown>[] };
export function recordSceneCommit() { measurements.commits++; }

/** Development instrumentation and screenshot hooks; never drive the game through React state. */
export function ScenePerformance({ overlayRef, positionRef, cameraRef, controlsRef, world, mode }: {
  overlayRef: RefObject<HTMLPreElement | null>; positionRef: RefObject<WorldPoint>; cameraRef: RefObject<CameraIntent>;
  controlsRef: RefObject<WorldControls>; world: NeighborhoodWorld; mode: CameraMode;
}) {
  const get = useThree(s => s.get);
  const interval = useRef({ start: 0, frames: 0, commits: 0, times: [] as number[] });
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const { gl, scene, camera } = get();
    const api = {
      gl, scene, camera, get, positionRef, cameraRef, controlsRef,
      districts: world.districts,
      teleport: (point: WorldPoint) => { positionRef.current = { ...point }; controlsRef.current.path = []; controlsRef.current.destination = null; },
      orbit: (value: Partial<Pick<CameraIntent, "angle" | "pitch" | "distance">>) => {
        const c = cameraRef.current;
        if (value.angle !== undefined) c.angle = c.angleGoal = value.angle;
        if (value.pitch !== undefined) c.pitch = c.pitchGoal = Math.max(ORBIT.minPitch, Math.min(ORBIT.maxPitch, value.pitch));
        if (value.distance !== undefined) c.distance = c.distanceGoal = Math.max(ORBIT.minDistance, Math.min(ORBIT.maxDistance, value.distance));
        Object.assign(c, { lastInput: performance.now() / 1000, recenterAngle: null, spin: 0 });
      },
    };
    Object.assign(window, { __lifeScene: api, __lifePerf: measurements });
    return () => { Reflect.deleteProperty(window, "__lifeScene"); Reflect.deleteProperty(window, "__lifePerf"); };
  }, [get, positionRef, cameraRef, controlsRef, world]);
  useFrame(({ gl, camera, scene }, delta) => {
    if (process.env.NODE_ENV === "production") return;
    measurements.frames++;
    const now = performance.now(), sample = interval.current;
    if (!sample.start) { sample.start = now; sample.commits = measurements.commits; return; }
    sample.frames++; sample.times.push(delta * 1000);
    if (now - sample.start < 1000) return;
    const elapsed = (now - sample.start) / 1000, times = sample.times.sort((a, b) => a - b);
    const districts: Record<string, string> = {};
    let shadowCasters = 0, animated = 0;
    scene.traverseVisible(o => { if (o instanceof Mesh && o.castShadow) shadowCasters++; if (o.userData.animated || o.name.startsWith("transit:") || o.name === "life-player") animated++; });
    scene.traverse(o => { if (o.name.startsWith("scene-chunk:")) districts[o.name.slice(12)] = o.userData.lod; });
    const entry = {
      at: now, mode, fps: sample.frames / elapsed, frameMs: times.reduce((a, b) => a + b, 0) / times.length,
      p95Ms: times[Math.floor(times.length * 0.95)], calls: gl.info.render.calls, triangles: gl.info.render.triangles,
      geometries: gl.info.memory.geometries, textures: gl.info.memory.textures,
      commits: (measurements.commits - sample.commits) / elapsed, dpr: gl.getPixelRatio(),
      camera: camera.position.toArray(), position: { ...positionRef.current }, districts, shadowCasters, animated,
    };
    measurements.samples.push(entry);
    if (measurements.samples.length > 120) measurements.samples.shift();
    const overlay = overlayRef.current;
    if (overlay) overlay.hidden = new URLSearchParams(location.search).get("perf") !== "1";
    if (overlay && !overlay.hidden) {
      overlay.hidden = false;
      overlay.textContent = `${entry.fps.toFixed(0)} fps · ${entry.frameMs.toFixed(1)} ms (p95 ${entry.p95Ms.toFixed(1)})\n${entry.calls}/${SCENE_BUDGET.calls} calls · ${Math.round(entry.triangles / 1000)}/500k triangles\nDPR ${entry.dpr.toFixed(2)} · ${entry.commits.toFixed(1)} scene commits/s\n${shadowCasters}/80 casters · ${animated}/24 animated\n${Object.entries(districts).map(([id, lod]) => `${id}: ${lod}`).join("\n")}`;
    }
    sample.start = now; sample.frames = 0; sample.commits = measurements.commits; sample.times = [];
  });
  return null;
}
