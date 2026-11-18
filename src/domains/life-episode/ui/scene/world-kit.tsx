"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Object3D, type Group, type InstancedMesh } from "three";
import type { NeighborhoodWorld, WorldBuilding } from "../../world";
import { Box, RooftopPlanter, material } from "./pieces";

const BOX = new BoxGeometry(1, 1, 1);
type Placement = { p: [number, number, number]; s: [number, number, number] };
function RepeatedBoxes({ placements, color }: { placements: Placement[]; color: string }) {
  const meshRef = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const dummy = new Object3D();
    placements.forEach(({ p, s }, i) => { dummy.position.set(...p); dummy.scale.set(...s); dummy.updateMatrix(); meshRef.current!.setMatrixAt(i, dummy.matrix); });
    meshRef.current!.instanceMatrix.needsUpdate = true;
    meshRef.current!.computeBoundingSphere();
  }, [placements]);
  return <instancedMesh ref={meshRef} args={[BOX, material(color), placements.length]} castShadow receiveShadow />;
}

export function BuildingFutureKit(props: { building: WorldBuilding; height: number; world: NeighborhoodWorld; accent: string }) {
  return props.world.city.name === "Roma" ? null : <GenericBuildingFutureKit {...props} />;
}

function GenericBuildingFutureKit({ building: b, height, world, accent }: { building: WorldBuilding; height: number; world: NeighborhoodWorld; accent: string }) {
  const c = world.city.colors;
  const panels = useMemo<Placement[]>(() => Array.from({ length: 8 }, (_, i) => ({ p: [b.x - 0.6 + (i % 4 + 0.5) * (b.width + 0.2) / 4, 2.55 + Math.floor(i / 4) * 0.08, b.y - 0.5 + (Math.floor(i / 4) + 0.5) * b.depth / 2], s: [(b.width + 0.2) / 4 - 0.035, 0.07, b.depth / 2 - 0.035] })), [b]);
  const posts = useMemo<Placement[]>(() => [[0, 0], [b.width, 0], [0, b.depth], [b.width, b.depth]].map(([x, z]) => ({ p: [b.x - 0.6 + x, 1.3, b.y - 0.6 + z], s: [0.06, 2.6, 0.06] })), [b]);
  const roofRise = world.city.architecture.roofStyle === "flat" ? 0 : Math.min(1.25, b.depth * 0.3);
  return <group>
    {b.solarCanopy && <><RepeatedBoxes placements={panels} color={c.solar} /><RepeatedBoxes placements={posts} color={c.iron} /></>}
    {b.rooftopGarden && <group position={[b.x + b.width / 2, height + (world.city.architecture.roofStyle === "flat" ? 0 : Math.min(1.25, b.depth * 0.3)), b.y + b.depth / 2 - 0.4]}>
      <group position={[-0.8, 0, 0]}><RooftopPlanter /></group><group position={[0.8, 0, 0]}><RooftopPlanter /></group>
    </group>}
    {b.hologram && <Box p={[b.x + b.width / 2 - 0.5, height + 0.25, b.y + b.depth - 0.45]} s={[1.6, 0.48, 0.035]} c={accent} emissive={accent} opacity={0.38} shadow={false} />}
    {b.solarRoof && [-1, 1].map(side => <group key={side} position={[b.x + b.width / 2 - 0.5, height + roofRise / 2 + 0.12, b.y + b.depth / 2 - 0.5 + side * b.depth / 4]} rotation={[side * Math.atan2(roofRise, b.depth / 2), 0, 0]}>
      <Box s={[b.width * 0.88, 0.055, Math.hypot(b.depth / 2, roofRise) * 0.88]} c={c.solar} shadow={false} />
      {[-0.3, 0, 0.3].map(x => <Box key={x} p={[x * b.width, 0.04, 0]} s={[0.025, 0.015, Math.hypot(b.depth / 2, roofRise) * 0.88]} c={c.glass} shadow={false} />)}
    </group>)}
    {b.lightBands && Array.from({ length: b.floors - 1 }, (_, i) => <Box key={i} p={[b.x + b.width / 2 - 0.5, (i + 1) * height / b.floors, b.y + b.depth - 0.38]} s={[b.width * 0.93, 0.025, 0.025]} c={accent} emissive={accent} shadow={false} />)}
  </group>;
}

export function WorldKit(props: { world: NeighborhoodWorld; accent: string; reducedMotion: boolean }) {
  return props.world.city.name === "Roma" ? null : <GenericWorldKit {...props} />;
}

function GenericWorldKit({ world, accent, reducedMotion }: { world: NeighborhoodWorld; accent: string; reducedMotion: boolean }) {
  const trainRef = useRef<Group>(null), droneRef = useRef<Group>(null);
  const elapsedRef = useRef(0);
  const city = world.city, c = city.colors, transit = city.transit;
  const length = transit ? Math.hypot(transit.to.x - transit.from.x, transit.to.y - transit.from.y) : 0;
  const pylons = useMemo<Placement[]>(() => transit ? Array.from({ length: Math.max(2, Math.ceil(length / 7)) }, (_, i) => {
    const k = i / (Math.max(2, Math.ceil(length / 7)) - 1);
    return { p: [transit.from.x + (transit.to.x - transit.from.x) * k, transit.height / 2, transit.from.y + (transit.to.y - transit.from.y) * k], s: [0.3, transit.height, 0.3] };
  }) : [], [transit, length]);
  useFrame((_, delta) => {
    if (!reducedMotion) elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;
    if (trainRef.current && transit) {
      const k = ((t * 0.035) + 0.25) % 1;
      trainRef.current.position.set(transit.from.x + (transit.to.x - transit.from.x) * k, transit.height + 0.42, transit.from.y + (transit.to.y - transit.from.y) * k);
      trainRef.current.visible = k > 0.08 && k < 0.92;
    }
    if (droneRef.current && city.drone) droneRef.current.position.set(city.drone.x + Math.sin(t * 0.2) * 2.5, city.drone.height + Math.sin(t * 1.4) * 0.16, city.drone.y + Math.cos(t * 0.16) * 1.5);
  });
  const angle = transit ? -Math.atan2(transit.to.y - transit.from.y, transit.to.x - transit.from.x) : 0;
  return <group name="static-scenery">
    {transit && <>
      {transit.kind === "rail" && <RepeatedBoxes placements={pylons} color={c.stone} />}
      <group position={[(transit.from.x + transit.to.x) / 2, transit.height, (transit.from.y + transit.to.y) / 2]} rotation={[0, angle, 0]}>
        <Box s={[length, 0.2, 0.65]} c={c.stone} />
        {[-0.24, 0.24].map(z => <Box key={z} p={[0, 0.14, z]} s={[length, 0.05, 0.04]} c={c.iron} />)}
      </group>
      <group ref={trainRef} rotation={[0, angle, 0]}>
        {[-1.65, 0, 1.65].map(x => <group key={x} position={[x, 0, 0]}>
          <Box s={[1.55, 0.55, 0.56]} c={c.transit} /><Box p={[0, 0.07, 0.29]} s={[1.3, 0.2, 0.02]} c={c.glass} />
          <Box p={[0, -0.15, 0.3]} s={[1.45, 0.035, 0.02]} c={accent} emissive={accent} shadow={false} />
        </group>)}
      </group>
    </>}
    {city.drone && <group ref={droneRef}>
      <Box s={[0.45, 0.16, 0.4]} c={c.transit} /><Box p={[0, -0.25, 0]} s={[0.25, 0.27, 0.24]} c={c.wood} />
      {[-1, 1].flatMap(x => [-1, 1].map(z => <group key={`${x}:${z}`} position={[x * 0.28, 0, z * 0.28]}>
        <Box s={[0.5, 0.04, 0.06]} r={[0, x * z * Math.PI / 4, 0]} c={c.iron} />
        <mesh position={[x * 0.14, 0.07, z * 0.14]} material={material(c.iron)}><cylinderGeometry args={[0.18, 0.18, 0.025, 12]} /></mesh>
      </group>))}
    </group>}
    {city.landmark && <group position={[city.landmark.x, 0, city.landmark.y]} scale={city.landmark.scale}>
      <Box p={[0, 0.5, 0]} s={[1.6, 1, 1.6]} c={city.landmark.color} />
      <mesh position={[0, 1.25, 0]} material={material(city.landmark.color)}>
        {city.landmark.kind === "dome" ? <sphereGeometry args={[0.8, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /> : <cylinderGeometry args={[0.35, 0.4, 2, 8]} />}
      </mesh>
      <Box p={[0, 2.1, 0]} s={[0.18, 0.35, 0.18]} c={city.landmark.color} />
    </group>}
  </group>;
}
