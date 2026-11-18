"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, MeshStandardMaterial, Object3D, ShaderMaterial, type InstancedMesh } from "three";
import { districtAt, distance, type NeighborhoodWorld, type WorldPoint, type WorldTransitRoute } from "../../world";
import { landmarkParts, transitPosition, vehicleParts, type LandmarkPart } from "./district-layout";
import { SceneChunk, SCENE_BUDGET } from "./scene-chunks";
import { DISTRICT_GEOMETRY, bakeDistrictParts } from "./district-geometry";
import { hologramMaterial } from "./district-hologram";
import { RomeKitDistricts, RomeKitTraffic } from "./art/kit-assets";

const PHYSICAL = new MeshStandardMaterial({ color: "#fff", roughness: 1, flatShading: true });
const FLEET_PHYSICAL = new MeshStandardMaterial({ color: "#fff", vertexColors: true, roughness: 0.75, flatShading: true });

function Instances({ parts, accent, positionRef, reducedMotion = false }: { parts: LandmarkPart[]; accent: string; positionRef?: RefObject<WorldPoint>; reducedMotion?: boolean }) {
  const meshRef = useRef<InstancedMesh>(null);
  const shaderRef = useRef<ShaderMaterial | null>(null);
  const mode = parts[0].mode;
  const surface = useMemo(() => mode === "physical" ? PHYSICAL : mode === "hologram" ? hologramMaterial(accent) : new MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.7, transparent: true, opacity: mode === "aerial" ? 0.09 : 0.7, depthWrite: false, roughness: 1, flatShading: true }), [accent, mode]);
  const center = useMemo(() => ({ x: parts.reduce((sum, p) => sum + p.p[0], 0) / parts.length, y: parts.reduce((sum, p) => sum + p.p[2], 0) / parts.length }), [parts]);
  useLayoutEffect(() => { shaderRef.current = surface instanceof ShaderMaterial ? surface : null; }, [surface]);
  useFrame(({ clock }) => { if (!reducedMotion && shaderRef.current && positionRef && distance(positionRef.current, center) < SCENE_BUDGET.animationDistance) shaderRef.current.uniforms.time.value = clock.elapsedTime; });
  useLayoutEffect(() => {
    const mesh = meshRef.current!, dummy = new Object3D(), color = new Color();
    parts.forEach((part, i) => {
      dummy.position.set(...part.p); dummy.scale.set(...part.s); dummy.rotation.set(...(part.r ?? [0, 0, 0])); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(mode === "physical" ? part.color : "#fff"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [parts, mode]);
  useLayoutEffect(() => () => { if (surface !== PHYSICAL) surface.dispose(); }, [surface]);
  return <instancedMesh ref={meshRef} args={[DISTRICT_GEOMETRY[parts[0].shape], surface, parts.length]} receiveShadow={mode === "physical"} />;
}

function Assembly({ parts, accent, positionRef, reducedMotion }: { parts: LandmarkPart[]; accent: string; positionRef?: RefObject<WorldPoint>; reducedMotion?: boolean }) {
  const batches = useMemo(() => {
    const groups = new Map<string, LandmarkPart[]>();
    for (const part of parts) {
      const key = `${part.shape}:${part.mode}`;
      const batch = groups.get(key) ?? []; batch.push(part); groups.set(key, batch);
    }
    return [...groups.entries()];
  }, [parts]);
  return <group>{batches.map(([key, batch]) => <Instances key={key} parts={batch} accent={accent} positionRef={positionRef} reducedMotion={reducedMotion} />)}</group>;
}

function trackParts(world: NeighborhoodWorld, route: WorldTransitRoute): LandmarkPart[] {
  const parts: LandmarkPart[] = [], c = world.city.colors;
  if (route.kind !== "maglev" && route.kind !== "pod" && !route.guide) return parts;
  route.points.slice(1).forEach((b, i) => {
    const a = route.points[i], dx = b.x - a.x, dz = b.y - a.y, dy = b.height - a.height;
    const length = Math.hypot(dx, dz, dy), horizontal = Math.hypot(dx, dz);
    const r: LandmarkPart["r"] = [-Math.atan2(dy, dz), Math.atan2(dx, Math.hypot(dy, dz)), 0];
    if (route.kind === "maglev") {
      parts.push({ shape: "box", mode: "physical", p: [(a.x + b.x) / 2, (a.height + b.height) / 2, (a.y + b.y) / 2], s: [1.5, 0.25, length], r, color: c.stone });
      for (let j = 0; j <= Math.ceil(horizontal / 7); j++) {
        const k = j / Math.ceil(horizontal / 7), h = a.height + dy * k;
        if (h < 2) continue;
        parts.push({ shape: "box", mode: "physical", p: [a.x + dx * k, h / 2, a.y + dz * k], s: [0.35, h, 0.4], color: c.stone });
      }
    }
    parts.push({ shape: "box", mode: route.guide ? "aerial" : "light", p: [(a.x + b.x) / 2, (a.height + b.height) / 2 + (route.kind === "maglev" ? 0.16 : 0.07), (a.y + b.y) / 2], s: [route.guide ? 0.025 : route.kind === "maglev" ? 0.08 : 0.12, 0.025, length], r, color: c.cream });
  });
  return parts;
}

function FleetKind({ world, routes, accent, reducedMotion, positionRef }: { world: NeighborhoodWorld; routes: WorldTransitRoute[]; accent: string; reducedMotion: boolean; positionRef: RefObject<WorldPoint> }) {
  const physicalRef = useRef<InstancedMesh>(null), lightRef = useRef<InstancedMesh>(null);
  const dummyRef = useRef(new Object3D());
  const routeBounds = useMemo(() => routes.map(route => ({ route,
    minX: Math.min(...route.points.map(p => p.x)), maxX: Math.max(...route.points.map(p => p.x)),
    minY: Math.min(...route.points.map(p => p.y)), maxY: Math.max(...route.points.map(p => p.y)),
  })), [routes]);
  const geometry = useMemo(() => {
    const parts = vehicleParts(world, routes[0]);
    return { physical: bakeDistrictParts(parts.filter(p => p.mode === "physical")), light: bakeDistrictParts(parts.filter(p => p.mode === "light")) };
  }, [world, routes]);
  const light = useMemo(() => new MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.9, transparent: true, opacity: 0.8, depthWrite: false }), [accent]);
  useLayoutEffect(() => () => { geometry.physical.dispose(); geometry.light.dispose(); light.dispose(); }, [geometry, light]);
  useFrame(({ clock }) => {
    const physical = physicalRef.current, glow = lightRef.current, dummy = dummyRef.current;
    if (!physical || !glow) return;
    let count = 0;
    const player = positionRef.current;
    for (const bounds of routeBounds) {
      const route = bounds.route, radius = route.visibility === "sky" ? 64 : SCENE_BUDGET.animationDistance;
      if (Math.hypot(Math.max(bounds.minX - player.x, 0, player.x - bounds.maxX), Math.max(bounds.minY - player.y, 0, player.y - bounds.maxY)) > radius) continue;
      const point = transitPosition(route, reducedMotion ? 0 : clock.elapsedTime);
      if (distance(player, point) > radius) continue;
      dummy.position.set(point.x, point.height, point.y); dummy.rotation.set(point.pitch, point.heading, 0, "YXZ"); dummy.updateMatrix();
      physical.setMatrixAt(count, dummy.matrix); glow.setMatrixAt(count, dummy.matrix); count++;
    }
    for (const mesh of [physical, glow]) { mesh.count = count; mesh.visible = count > 0; mesh.instanceMatrix.needsUpdate = true; mesh.userData.vehicles = count; }
  });
  return <group name={`fleet:${routes[0].kind}`}>
    <instancedMesh ref={physicalRef} args={[geometry.physical, FLEET_PHYSICAL, routes.length]} frustumCulled={false} userData={{ animated: true }} />
    <instancedMesh ref={lightRef} args={[geometry.light, light, routes.length]} frustumCulled={false} />
  </group>;
}

/** Each district has a handful of instanced draw calls. The tower remains a distant navigation landmark. */
export function DistrictFuture({ world, accent, reducedMotion, positionRef }: { world: NeighborhoodWorld; accent: string; reducedMotion: boolean; positionRef: RefObject<WorldPoint> }) {
  if (world.city.name === "Roma") return <><RomeKitDistricts world={world} positionRef={positionRef} /><RomeKitTraffic world={world} reducedMotion={reducedMotion} positionRef={positionRef} /></>;
  return <GenericDistrictFuture world={world} accent={accent} reducedMotion={reducedMotion} positionRef={positionRef} />;
}

function GenericDistrictFuture({ world, accent, reducedMotion, positionRef }: { world: NeighborhoodWorld; accent: string; reducedMotion: boolean; positionRef: RefObject<WorldPoint> }) {
  const groups = useMemo(() => {
    const byDistrict = new Map<string, LandmarkPart[]>();
    for (const landmark of world.landmarks) {
      const id = landmark.kind === "verticalGarden" ? landmark.id : districtAt(world, landmark)?.id ?? "outer";
      const parts = byDistrict.get(id) ?? []; parts.push(...landmarkParts(world, landmark)); byDistrict.set(id, parts);
    }
    const aerial: LandmarkPart[] = [];
    for (const route of world.transitRoutes) {
      const parts = trackParts(world, route);
      if (route.guide) aerial.push(...parts);
      else if (parts.length && !byDistrict.has(`track:${route.points.map(p => `${p.x},${p.y}`).join(";")}`)) byDistrict.set(`track:${route.points.map(p => `${p.x},${p.y}`).join(";")}`, parts);
    }
    if (aerial.length) byDistrict.set("aerial-lanes", aerial);
    return [...byDistrict.entries()].map(([id, parts]) => {
      const x = Math.min(...parts.map(p => p.p[0] - Math.hypot(...p.s) / 2));
      const y = Math.min(...parts.map(p => p.p[2] - Math.hypot(...p.s) / 2));
      const maxX = Math.max(...parts.map(p => p.p[0] + Math.hypot(...p.s) / 2));
      const maxY = Math.max(...parts.map(p => p.p[2] + Math.hypot(...p.s) / 2));
      return { id, parts: parts.filter(p => p.mode !== "hologram"), holograms: parts.filter(p => p.mode === "hologram"), bounds: { x, y, width: maxX - x, depth: maxY - y } };
    });
  }, [world]);
  const fleets = useMemo(() => [...new Set(world.transitRoutes.map(r => r.kind))].map(kind => world.transitRoutes.filter(r => r.kind === kind)), [world]);
  return <group name="district-future">
    {groups.map(({ id, parts, holograms, bounds }) => <group key={id}>
      {parts.length > 0 && <SceneChunk id={`future:${id}`} bounds={bounds} positionRef={positionRef}><Assembly parts={parts} accent={accent} /></SceneChunk>}
      {holograms.length > 0 && <Assembly parts={holograms} accent={accent} positionRef={positionRef} reducedMotion={reducedMotion} />}
    </group>)}
    {fleets.map(routes => <FleetKind key={routes[0].kind} world={world} routes={routes} accent={accent} reducedMotion={reducedMotion} positionRef={positionRef} />)}
  </group>;
}
