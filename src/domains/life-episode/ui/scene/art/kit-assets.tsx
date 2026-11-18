"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Object3D, Vector3, type InstancedMesh } from "three";
import type { NeighborhoodWorld, WorldBuilding, WorldPoint, WorldProp, WorldTransitRoute } from "../../../world";
import { italianBuildingTurns, italianKitInstances, type ItalianKitInstance } from "../../../packs/italian-world";
import { transitPosition } from "../district-layout";
import { SceneChunk, SCENE_BUDGET } from "../scene-chunks";
import { kitParts, type KitPart } from "./kit";

export type KitPlacement = ItalianKitInstance;

export function KitAsset({ asset, x = 0, y = 0, height = 0, scale = 1, turn = 0, pitch = 0 }: KitPlacement) {
  return <group position={[x, height, y]} scale={scale} rotation={[pitch, turn, 0, "YXZ"]} dispose={null}>
    {kitParts(asset).map((part, i) => <mesh key={i} geometry={part.geometry} material={part.material} castShadow={!part.material.transparent && part.material.emissiveIntensity === 0} receiveShadow />)}
  </group>;
}

function Instances({ part, placements }: { part: KitPart; placements: KitPlacement[] }) {
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const dummy = new Object3D();
    placements.forEach((p, i) => {
      dummy.position.set(p.x, p.height ?? 0, p.y); dummy.rotation.set(p.pitch ?? 0, p.turn ?? 0, 0, "YXZ");
      const scale = p.scale ?? 1; dummy.scale.set(...(typeof scale === "number" ? [scale, scale, scale] as const : scale));
      dummy.updateMatrix(); mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current!.instanceMatrix.needsUpdate = true; mesh.current!.computeBoundingSphere();
  }, [placements]);
  return <instancedMesh ref={mesh} args={[part.geometry, part.material, placements.length]} dispose={null} castShadow={!part.material.transparent && part.material.emissiveIntensity === 0} receiveShadow />;
}

/** Author repeated assets as instances; the owning SceneChunk bakes them into its material batches. */
function KitBatch({ placements }: { placements: KitPlacement[] }) {
  const groups = useMemo(() => {
    const map = new Map<string, KitPlacement[]>();
    for (const p of placements) { const group = map.get(p.asset) ?? []; group.push(p); map.set(p.asset, group); }
    return [...map];
  }, [placements]);
  return <>{groups.map(([asset, instances]) => instances.length === 1 ? <KitAsset key={asset} {...instances[0]} />
    : <group key={asset}>{kitParts(asset).map((part, i) => <Instances key={i} part={part} placements={instances} />)}</group>)}</>;
}

/** Pack-authored landmarks, planting and river architecture stay in small cullable static chunks. */
export function RomeKitDistricts({ world, positionRef }: { world: NeighborhoodWorld; positionRef: RefObject<WorldPoint> }) {
  const chunks = useMemo(() => {
    const map = new Map<string, KitPlacement[]>();
    const placements: KitPlacement[] = [...italianKitInstances];
    const river = world.river;
    if (river) {
      // Four-unit wall modules run below street level; no old primitive embankment remains.
      for (let y = river.y; y < river.y + river.depth; y += 4) for (const x of [river.x - .5, river.x + river.width - .5]) {
        if (world.landmarks.some(l => l.kind === "lightBridge" && y + 3.5 > l.y - .5 && y - .5 < l.y + l.depth - .5)) continue;
        placements.push({ asset: "embankment-wall", x, y: y + 1.5 });
      }
    }
    for (const p of placements) {
      const key = `${Math.floor(p.x / 16)}:${Math.floor(p.y / 16)}`;
      const group = map.get(key) ?? []; group.push(p); map.set(key, group);
    }
    return [...map].map(([id, placements]) => {
      const [x, y] = id.split(":").map(Number);
      return { id, placements, bounds: { x: x * 16, y: y * 16, width: 16, depth: 16 } };
    });
  }, [world]);
  return <group name="rome-blender-kit">{chunks.map(chunk => <SceneChunk key={chunk.id} id={`kit:${chunk.id}`} bounds={chunk.bounds} positionRef={positionRef}>
    <KitBatch placements={chunk.placements} />
  </SceneChunk>)}</group>;
}

export function RomeBuilding({ building: b, side }: { building: WorldBuilding; side: boolean }) {
  const x = b.width / 2, y = b.depth / 2;
  if (b.kind === "stall") return <KitAsset asset="rita-stall" x={x} y={y} scale={[b.width / 3, 1, b.depth / 2]} turn={italianBuildingTurns[b.id] ?? 0} />;
  if (b.kind === "kiosk") return <group>
    <KitAsset asset="palazzo-base" x={x} y={y} scale={[b.width / 3.6, .88, b.depth / 2.8]} />
    <KitAsset asset="palazzo-cornice" x={x} y={y} height={1.58} scale={[b.width / 3.6, 1, b.depth / 2.8]} />
  </group>;
  const scale: [number, number, number] = side ? [b.depth / 3.6, 1, b.width / 2.8] : [b.width / 3.6, 1, b.depth / 2.8];
  const roofAt = 1.8 + (b.floors - 1) * 1.4;
  return <group position={[x, 0, y]} rotation={[0, side ? Math.PI / 2 : 0, 0]}>
    <KitAsset asset="palazzo-base" x={0} y={0} scale={scale} />
    {Array.from({ length: b.floors - 1 }, (_, i) => <KitAsset key={i} asset="palazzo-floor" x={0} y={0} height={1.8 + i * 1.4} scale={scale} />)}
    <KitAsset asset="palazzo-cornice" x={0} y={0} height={roofAt} scale={scale} />
    <KitAsset asset="palazzo-roof" x={0} y={0} height={roofAt + .26} scale={scale} />
  </group>;
}

export function RomeProp({ prop }: { prop: WorldProp }) {
  // Fountain is static in RomeKitDistricts, rather than the legacy NearbyAnimation branch.
  if (prop.kind === "fountain" || prop.kind === "pigeons") return null;
  const assets: Partial<Record<WorldProp["kind"], string>> = { tree: "umbrella-pine", lemonTree: "plane-tree", cypress: "cypress", planter: "flower-planter", flowerbed: "flower-planter", bench: "bench", lamp: "charging-pole", cafeTable: "cafe-table", vespa: "pod", crates: "crate" };
  const asset = assets[prop.kind];
  return asset ? <KitAsset asset={asset} x={prop.x} y={prop.y} scale={prop.scale ?? 1} turn={-(prop.turn ?? 0) * Math.PI / 2} /> : null;
}

/** Animated fleets share loaded geometry and never re-render React while moving. */
function Fleet({ asset, routes, reducedMotion, positionRef }: { asset: string; routes: WorldTransitRoute[]; reducedMotion: boolean; positionRef: RefObject<WorldPoint> }) {
  const meshes = useRef<InstancedMesh[]>([]);
  const parts = kitParts(asset), cars = asset === "train-car" ? 3 : 1;
  const scratch = useMemo(() => ({ dummy: new Object3D(), offset: new Vector3() }), []);
  useFrame(({ clock }) => {
    let count = 0;
    const { dummy, offset } = scratch;
    for (const route of routes) {
      const point = transitPosition(route, reducedMotion ? 0 : clock.elapsedTime);
      const distance = Math.hypot(point.x - positionRef.current.x, point.y - positionRef.current.y);
      if (distance > (route.visibility === "sky" ? SCENE_BUDGET.farDistance : SCENE_BUDGET.animationDistance)) continue;
      dummy.rotation.set(point.pitch, point.heading, 0, "YXZ");
      for (let car = 0; car < cars; car++) {
        offset.set(0, 0, (car - (cars - 1) / 2) * 2.3).applyQuaternion(dummy.quaternion);
        dummy.position.set(point.x + offset.x, point.height + offset.y, point.y + offset.z); dummy.updateMatrix();
        for (const mesh of meshes.current) mesh.setMatrixAt(count, dummy.matrix);
        count++;
      }
    }
    for (const mesh of meshes.current) { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = true; }
  });
  return <group name={`kit-fleet:${asset}`} userData={{ animated: true }}>{parts.map((part, i) => <instancedMesh key={i} ref={mesh => { if (mesh) meshes.current[i] = mesh; }} args={[part.geometry, part.material, routes.length * cars]} frustumCulled={false} dispose={null} />)}</group>;
}

export function RomeKitTraffic({ world, reducedMotion, positionRef }: { world: NeighborhoodWorld; reducedMotion: boolean; positionRef: RefObject<WorldPoint> }) {
  const fleets = useMemo(() => ["train-car", "drone", "pod"].map(asset => ({ asset, routes: world.transitRoutes.filter(r => (r.kind === "maglev" ? "train-car" : r.kind === "drone" ? "drone" : "pod") === asset) })), [world]);
  return <>{fleets.filter(f => f.routes.length).map(f => <Fleet key={f.asset} {...f} reducedMotion={reducedMotion} positionRef={positionRef} />)}</>;
}
