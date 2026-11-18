"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Object3D, type InstancedMesh, type Mesh, type MeshStandardMaterial } from "three";
import { distance, walkingPath, type NeighborhoodWorld, type WorldPoint } from "../../world";
import { material } from "./pieces";
import type { WorldControls } from "./piazza-scene";

const SEGMENT = new BoxGeometry(1, 1, 1);
export function Wayfinder({ world, positionRef, target, controlsRef, accent, reducedMotion }: { world: NeighborhoodWorld; positionRef: RefObject<WorldPoint>; target: WorldPoint | null; controlsRef: RefObject<WorldControls>; accent: string; reducedMotion: boolean }) {
  const ribbonRef = useRef<InstancedMesh>(null), haloRef = useRef<InstancedMesh>(null), dashesRef = useRef<InstancedMesh>(null), ringRef = useRef<Mesh>(null);
  const routeRef = useRef<WorldPoint[]>([]), cellRef = useRef(""), elapsedRef = useRef(0);
  const dummy = useMemo(() => new Object3D(), []);
  const ribbon = useMemo(() => material(accent, { emissive: accent, transparent: 0.3 }), [accent]);
  const halo = useMemo(() => material(accent, { emissive: accent, transparent: 0.12 }), [accent]);
  const dash = useMemo(() => material(accent, { emissive: accent, transparent: 0.82 }), [accent]);
  useFrame((_, delta) => {
    const p = positionRef.current, mesh = ribbonRef.current, outer = haloRef.current, dashes = dashesRef.current;
    if (!mesh || !outer || !dashes) return;
    const destination = controlsRef.current.destination ?? target;
    if (!destination) { mesh.count = outer.count = dashes.count = 0; if (ringRef.current) ringRef.current.visible = false; return; }
    if (!reducedMotion) elapsedRef.current += Math.min(delta, 0.05);
    const key = `${Math.round(p.x)},${Math.round(p.y)}:${destination.x},${destination.y}`;
    if (key !== cellRef.current) { cellRef.current = key; const path = walkingPath(world, p, destination); routeRef.current = path.length ? [...path, destination] : []; }
    const fade = routeRef.current.length ? Math.min(1, Math.max(0, distance(p, destination) - 0.9)) : 0;
    (mesh.material as MeshStandardMaterial).opacity = fade * 0.3;
    (outer.material as MeshStandardMaterial).opacity = fade * 0.12;
    (dashes.material as MeshStandardMaterial).opacity = fade * 0.82;
    let from = p, travelled = 0, dashIndex = 0;
    const spacing = 0.72, flow = reducedMotion ? 0.12 : (elapsedRef.current * 0.6) % spacing;
    routeRef.current.forEach((to, i) => {
      const length = distance(from, to), angle = -Math.atan2(to.y - from.y, to.x - from.x);
      dummy.position.set((from.x + to.x) / 2, 0.09, (from.y + to.y) / 2);
      dummy.rotation.y = angle; dummy.scale.set(Math.max(0.001, length + 0.015), 0.012, 0.25); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      dummy.scale.z = 0.36; dummy.position.y = 0.083; dummy.updateMatrix(); outer.setMatrixAt(i, dummy.matrix);
      let s = Math.ceil((travelled - flow) / spacing) * spacing + flow - travelled;
      for (; s < length; s += spacing) {
        if (length < 0.001) break;
        const k = s / length;
        dummy.position.set(from.x + (to.x - from.x) * k, 0.106, from.y + (to.y - from.y) * k);
        dummy.scale.set(Math.min(0.28, length), 0.012, 0.14); dummy.updateMatrix(); dashes.setMatrixAt(dashIndex++, dummy.matrix);
      }
      travelled += length; from = to;
    });
    mesh.count = outer.count = routeRef.current.length; dashes.count = dashIndex;
    for (const m of [mesh, outer, dashes]) m.instanceMatrix.needsUpdate = true;
    if (ringRef.current) {
      ringRef.current.visible = true;
      ringRef.current.position.set(destination.x, 0.1, destination.y);
      const phase = reducedMotion ? 0.3 : (elapsedRef.current * 0.55) % 1;
      ringRef.current.scale.setScalar(0.8 + phase * 0.4);
      (ringRef.current.material as MeshStandardMaterial).opacity = fade * (reducedMotion ? 0.65 : 0.8 - phase * 0.5);
    }
  });
  const capacity = world.tiles.length * world.tiles[0].length + 1;
  return <group>
    <instancedMesh ref={haloRef} args={[SEGMENT, halo, capacity]} frustumCulled={false} />
    <instancedMesh ref={ribbonRef} args={[SEGMENT, ribbon, capacity]} frustumCulled={false} />
    <instancedMesh ref={dashesRef} args={[SEGMENT, dash, capacity * 2]} frustumCulled={false} />
    <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} material={material(accent, { emissive: accent, transparent: 0.67 })}>
      <ringGeometry args={[0.36, 0.4, 40]} />
    </mesh>
  </group>;
}
