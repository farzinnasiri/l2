"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type DirectionalLight } from "three";
import type { WorldPoint } from "../../world";

/** Stop the actual render loop, including all useFrame animation work. */
export function RenderLifecycle({ paused, postcard }: { paused: boolean; postcard: boolean }) {
  const setFrameloop = useThree(s => s.setFrameloop);
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(settle);
      setFrameloop(paused || document.hidden ? "never" : "always");
      // Allow the postcard lens to settle before freezing; Snapshot explicitly renders its photo.
      if (postcard && !paused && !document.hidden) settle = setTimeout(() => setFrameloop("never"), 1200);
    };
    update(); document.addEventListener("visibilitychange", update);
    return () => { clearTimeout(settle); document.removeEventListener("visibilitychange", update); };
  }, [paused, postcard, setFrameloop]);
  return null;
}

/** One shadow map that follows the learner, snapped to its texel grid so shadows never shimmer.
 * Shadow casting is decided once at bake time (chunks keep their authored flags); three culls casters
 * against the light frustum, so nothing scans the scene graph while playing. */
export function FollowShadows({ lightRef, positionRef }: { lightRef: RefObject<DirectionalLight | null>; positionRef: RefObject<WorldPoint> }) {
  const offset = useRef(new Vector3(12, 24, 10));
  useFrame(({ gl }) => {
    const light = lightRef.current;
    if (!light) return;
    gl.shadowMap.autoUpdate = true;
    const camera = light.shadow.camera, texel = (camera.right - camera.left) / light.shadow.mapSize.x;
    const p = positionRef.current, x = Math.round(p.x / texel) * texel, z = Math.round(p.y / texel) * texel;
    light.position.set(x + offset.current.x, offset.current.y, z + offset.current.z);
    light.target.position.set(x, 0, z); light.target.updateMatrixWorld();
  }, -1);
  return null;
}
