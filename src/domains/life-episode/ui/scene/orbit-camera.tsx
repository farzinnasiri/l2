"use client";

import { useRef, type RefObject } from "react";
import { useReducedMotion } from "framer-motion";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import { conversationFrame } from "./scene-framing";
import { recenterOrbit, settleOrbit, type CameraIntent } from "./camera-intent";
import { sightUniforms } from "./sight-fade";
import type { NeighborhoodWorld, WorldPoint } from "../../world";
import type { CameraMode } from "./piazza-scene";

/** Seconds a framing change (explore ↔ talk ↔ phone) takes to blend. */
const TRANSITION = 0.9;

/**
 * Third-person camera. While exploring it sits exactly on the smoothed orbit, so drags feel
 * direct. Mode changes blend over TRANSITION seconds. Buildings that block the view dissolve
 * (see sight-fade); the camera never shortens toward the player.
 */
export function OrbitCamera({ mode, positionRef, focusRef, zoom, center, world, intentRef }: {
  mode: CameraMode; positionRef: RefObject<WorldPoint>; focusRef: RefObject<WorldPoint | null>; zoom: number;
  center: Vector3; world: NeighborhoodWorld; intentRef: RefObject<CameraIntent>;
}) {
  const reducedMotion = Boolean(useReducedMotion());
  const state = useRef({ look: center.clone(), desired: new Vector3(), target: new Vector3(), mode, since: -1, initialized: false, shift: 0, fov: 42 });
  useFrame(({ clock, camera, size }, delta) => {
    const s = state.current, intent = intentRef.current, p = positionRef.current;
    const dt = Math.min(delta, 0.1), now = clock.elapsedTime;
    if (s.mode !== mode || s.since < 0) { s.mode = mode; s.since = now; }
    const blend = reducedMotion || !s.initialized ? 1 : Math.min(1, (now - s.since) / TRANSITION);
    const portrait = size.width / size.height < 0.85;
    const { target, desired } = s;
    let fov = 42, shift = 0, horizontalShift = 0;
    sightUniforms.sightEnabled.value = mode === "title" || mode === "postcard" ? 0 : 1;

    if (mode === "title" || mode === "postcard") {
      target.copy(center); target.y = 1;
      if (!portrait && mode === "title") { target.x -= 4; target.z += 4; }
      const distance = portrait ? 49 : 34, height = 0.72, angle = Math.PI / 4 + Math.sin((reducedMotion ? 0 : now) * 0.09) * 0.08;
      const horizontal = distance / Math.hypot(1, height);
      desired.set(target.x + Math.cos(angle) * horizontal, target.y + horizontal * height, target.z + Math.sin(angle) * horizontal);
      fov = 48;
    } else if (mode === "talk" && focusRef.current) {
      const talk = conversationFrame(p, focusRef.current, size.width / size.height, world);
      target.set(talk.target.x, talk.target.y, talk.target.z);
      desired.set(talk.eye.x, talk.eye.y, talk.eye.z);
      fov = talk.fov; horizontalShift = talk.horizontalShift;
      sightUniforms.sightTarget.value.set(focusRef.current.x, 0.9, focusRef.current.y);
    } else if (mode === "phone") {
      target.set(p.x, 1.35, p.y);
      const distance = portrait ? 10.5 : 7.5, height = 0.65, angle = Math.PI / 4, horizontal = distance / Math.hypot(1, height);
      desired.set(target.x + Math.cos(angle) * horizontal, target.y + horizontal * height, target.z + Math.sin(angle) * horizontal);
      fov = 48;
      sightUniforms.sightTarget.value.set(p.x, 1, p.y);
    } else {
      recenterOrbit(intent, performance.now() / 1000, dt, reducedMotion);
      settleOrbit(intent, dt, reducedMotion);
      target.set(p.x, 1.1, p.y);
      const distance = intent.distance * zoom * (portrait ? 1.15 : 1);
      const horizontal = distance * Math.cos(intent.pitch);
      desired.set(target.x + Math.cos(intent.angle) * horizontal, target.y + distance * Math.sin(intent.pitch), target.z + Math.sin(intent.angle) * horizontal);
      shift = 0.1;
      sightUniforms.sightTarget.value.set(p.x, 1, p.y);
    }

    // During a blend, ease from wherever the camera is; afterwards follow exactly.
    const ease = blend >= 1 ? 1 : 1 - Math.exp(-dt * 7);
    s.initialized = true;
    if (ease >= 1) { camera.position.copy(desired); s.look.copy(target); }
    else { camera.position.lerp(desired, ease); s.look.lerp(target, ease); }
    s.fov += (fov - s.fov) * (ease >= 1 ? Math.min(1, dt * 8) : ease);
    s.shift += (shift - s.shift) * Math.min(1, dt * 6);
    if ("fov" in camera && typeof camera.fov === "number") {
      camera.fov = s.fov;
      if ("setViewOffset" in camera && typeof camera.setViewOffset === "function") camera.setViewOffset(size.width, size.height,
        portrait ? size.width * (mode === "talk" ? horizontalShift : mode === "phone" ? 0.27 : 0) : 0,
        -size.height * s.shift, size.width, size.height);
      camera.updateProjectionMatrix();
    }
    camera.lookAt(s.look); camera.updateMatrixWorld();
    sightUniforms.sightEye.value.copy(camera.position);
  }, -10);
  return null;
}
