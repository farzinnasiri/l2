"use client";

import { useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useReducedMotion } from "framer-motion";
import { useCityTheme } from "./city-theme";
import { isVisible } from "./scene-chunks";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, type BufferGeometry, CapsuleGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, MeshStandardMaterial, Shape, SphereGeometry, type Group, type Mesh, type Object3D } from "three";
import type { CharacterLook, WorldBuilding, WorldProp } from "../../world";
import { RomeBuilding, RomeProp } from "./art/kit-assets";

/* Shared geometry and a material cache keep hundreds of small pieces cheap. */
const BOX = new BoxGeometry(1, 1, 1);
const SPHERE = new SphereGeometry(0.5, 12, 8);
const LOW_SPHERE = new IcosahedronGeometry(0.5, 1);
const BLOB = new IcosahedronGeometry(0.5, 0);
const CYLINDER = new CylinderGeometry(0.5, 0.5, 1, 14);
const OCTAGON = new CylinderGeometry(0.5, 0.5, 1, 8);
const POT = new CylinderGeometry(0.5, 0.36, 1, 10);
const CONE = new ConeGeometry(0.5, 1, 7);
const UMBRELLA = new ConeGeometry(0.5, 1, 8, 1, true);
const CAPSULE = new CapsuleGeometry(0.5, 1, 4, 10);
const CAP = new SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);

const materials = new Map<string, MeshStandardMaterial>();
export function material(color: string, options: { emissive?: string; transparent?: number; rough?: number } = {}) {
  const key = `${color}|${options.emissive ?? ""}|${options.transparent ?? ""}|${options.rough ?? ""}`;
  let value = materials.get(key);
  if (!value) {
    value = new MeshStandardMaterial({ color, roughness: options.rough ?? 0.88, metalness: 0, flatShading: true });
    if (options.emissive) { value.emissive = new Color(options.emissive); value.emissiveIntensity = 0.9; }
    if (options.transparent !== undefined) { value.transparent = true; value.opacity = options.transparent; value.depthWrite = false; }
    materials.set(key, value);
  }
  return value;
}
export function shade(hex: string, amount: number) {
  const color = new Color(hex);
  return `#${(amount < 0 ? color.lerp(new Color("#000"), -amount) : color.lerp(new Color("#fff"), amount)).getHexString()}`;
}

type V3 = [number, number, number];
type PartProps = { p?: V3; s?: V3 | number; r?: V3; c: string; shadow?: boolean; emissive?: string; opacity?: number };
function part(geometry: BufferGeometry) {
  return function Part({ p, s = 1, r, c, shadow = true, emissive, opacity }: PartProps) {
    return <mesh geometry={geometry} material={material(c, { emissive, transparent: opacity })} position={p} scale={s} rotation={r} castShadow={shadow} receiveShadow />;
  };
}
export const Box = part(BOX);
const Ball = part(SPHERE);
const LowBall = part(LOW_SPHERE);
const Blob = part(BLOB);
const Cyl = part(CYLINDER);
const Oct = part(OCTAGON);
const Pot = part(POT);
const Cone = part(CONE);
const Capsule = part(CAPSULE);
const Cap = part(CAP);

function hash(x: number, y: number) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }

/* ---------- Characters ---------- */

export type CharacterMotion = { walking: boolean; talking: boolean };
export function Chibi({ look, motionRef, scale = 1, children, phase = 0, wristRef }: { look: CharacterLook; motionRef?: RefObject<CharacterMotion>; phase?: number; scale?: number; children?: ReactNode; wristRef?: RefObject<Object3D | null> }) {
  const { colors } = useCityTheme();
  const reducedMotion = useReducedMotion();
  const body = useRef<Group>(null), left = useRef<Group>(null), right = useRef<Group>(null), armL = useRef<Group>(null), armR = useRef<Group>(null), head = useRef<Group>(null), mouth = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!isVisible(body.current)) return;
    const t = reducedMotion ? phase : clock.elapsedTime + phase;
    const walking = motionRef?.current?.walking ?? false, talking = motionRef?.current?.talking ?? false;
    const swing = walking ? Math.sin(t * 11) * 0.65 : 0;
    if (left.current) left.current.rotation.x = swing;
    if (right.current) right.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = walking ? -swing * 0.8 : Math.sin(t * 1.6) * 0.04;
    if (armR.current) armR.current.rotation.x = walking ? swing * 0.8 : talking ? -0.5 + Math.sin(t * 5) * 0.25 : -Math.sin(t * 1.6) * 0.04;
    if (body.current) body.current.position.y = walking ? Math.abs(Math.sin(t * 11)) * 0.05 : Math.sin(t * 2) * 0.008;
    if (head.current) head.current.rotation.z = talking ? Math.sin(t * 4) * 0.06 : Math.sin(t * 0.9) * 0.025;
    if (mouth.current) mouth.current.scale.y = talking ? 0.02 + Math.abs(Math.sin(t * 12)) * 0.05 : 0.02;
  });
  const style = look.hairStyle ?? "short";
  return <group scale={scale}>
    <group ref={body}>
      <group ref={left} position={[-0.09, 0.3, 0]}><Capsule p={[0, -0.14, 0]} s={[0.14, 0.12, 0.14]} c={look.trousers} /><Box p={[0, -0.27, 0.04]} s={[0.13, 0.07, 0.2]} c={colors.wood} /></group>
      <group ref={right} position={[0.09, 0.3, 0]}><Capsule p={[0, -0.14, 0]} s={[0.14, 0.12, 0.14]} c={look.trousers} /><Box p={[0, -0.27, 0.04]} s={[0.13, 0.07, 0.2]} c={colors.wood} /></group>
      <Capsule p={[0, 0.47, 0]} s={[0.38, 0.17, 0.32]} c={look.shirt} />
      {look.apron && <Box p={[0, 0.42, 0.15]} s={[0.3, 0.3, 0.04]} c={look.apron} />}
      <group ref={armL} position={[-0.23, 0.6, 0]}><Capsule p={[0, -0.12, 0]} s={[0.11, 0.13, 0.11]} c={look.shirt} /><Ball p={[0, -0.26, 0]} s={0.1} c={look.skin} /></group>
      <group ref={armR} position={[0.23, 0.6, 0]}><object3D ref={wristRef} position={[0, -0.26, 0]} /><Capsule p={[0, -0.12, 0]} s={[0.11, 0.13, 0.11]} c={look.shirt} /><Ball p={[0, -0.26, 0]} s={0.1} c={look.skin} /></group>
      <group ref={head} position={[0, 0.88, 0]}>
        <Ball s={[0.54, 0.5, 0.5]} c={look.skin} />
        {style !== "bald" && <Cap p={[0, 0.05, -0.02]} s={[0.58, 0.5, 0.58]} r={[-0.55, 0, 0]} c={look.hair} />}
        {style === "bun" && <Ball p={[0, 0.2, -0.17]} s={0.17} c={look.hair} />}
        {style === "long" && <Box p={[0, -0.1, -0.15]} s={[0.5, 0.42, 0.18]} c={look.hair} />}
        <Ball p={[-0.09, -0.01, 0.235]} s={[0.055, 0.07, 0.03]} c={colors.iron} shadow={false} />
        <Ball p={[0.09, -0.01, 0.235]} s={[0.055, 0.07, 0.03]} c={colors.iron} shadow={false} />
        <Ball p={[-0.15, -0.08, 0.2]} s={[0.07, 0.04, 0.02]} c={colors.flower} shadow={false} />
        <Ball p={[0.15, -0.08, 0.2]} s={[0.07, 0.04, 0.02]} c={colors.flower} shadow={false} />
        <mesh ref={mouth} name="character-mouth" geometry={BOX} material={material(colors.wood)} position={[0, -0.11, 0.24]} scale={[0.07, 0.02, 0.02]} />
        {look.hat && <><Cyl p={[0, 0.17, -0.01]} s={[0.5, 0.14, 0.5]} c={look.hat} /><Box p={[0, 0.12, 0.22]} s={[0.36, 0.03, 0.18]} c={shade(look.hat, -0.15)} /></>}
      </group>
      {look.backpack && <Box p={[0, 0.5, -0.2]} s={[0.32, 0.32, 0.14]} c={look.backpack} />}
      {children}
    </group>
  </group>;
}

/* ---------- Buildings ---------- */

function roofGeometry(depth: number, rise: number, length: number) {
  const shape = new Shape();
  shape.moveTo(0, 0); shape.lineTo(-depth, 0); shape.lineTo(-depth / 2, rise); shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

function Window({ x, y, facing, flowers, shutters, balcony }: { x: number; y: number; facing: "front" | "side"; flowers?: boolean; shutters?: string; balcony?: boolean }) {
  const { colors, architecture } = useCityTheme();
  return <group position={facing === "front" ? [x, y, 0] : [0, y, x]} rotation={facing === "side" ? [0, Math.PI / 2, 0] : undefined}>
    <Box p={[0, 0, 0.01]} s={[0.36, 0.56, 0.05]} c={colors.cream} shadow={false} />
    <Box p={[0, 0.01, 0.03]} s={[0.25, 0.44, 0.03]} c={colors.glass} shadow={false} />
    <Box p={[0, 0.01, 0.045]} s={[0.025, 0.44, 0.01]} c={colors.cream} shadow={false} />
    <Box p={[-0.27, 0, 0.03]} s={[0.17, 0.54, 0.03]} c={shutters ?? architecture.shutters} shadow={false} />
    <Box p={[0.27, 0, 0.03]} s={[0.17, 0.54, 0.03]} c={shutters ?? architecture.shutters} shadow={false} />
    <Box p={[0, -0.3, 0.05]} s={[0.44, 0.04, 0.1]} c={colors.cream} />
    {flowers && !balcony && <><Box p={[0, -0.25, 0.08]} s={[0.34, 0.08, 0.1]} c={colors.terracotta} /><Ball p={[-0.1, -0.19, 0.09]} s={0.08} c={colors.flower} /><Ball p={[0.02, -0.18, 0.1]} s={0.08} c={colors.orange} /><Ball p={[0.12, -0.19, 0.09]} s={0.08} c={colors.flower} /><Blob p={[0, -0.2, 0.07]} s={[0.3, 0.08, 0.08]} c={colors.foliage} /></>}
    {balcony && <group position={[0, -0.3, 0.18]}>
      <Box s={[0.78, 0.05, 0.36]} c={colors.cream} />
      <Box p={[0, 0.15, 0.17]} s={[0.78, 0.02, 0.02]} c={colors.iron} />
      {[-0.35, -0.21, -0.07, 0.07, 0.21, 0.35].map(i => <Box key={i} p={[i, 0.08, 0.17]} s={[0.015, 0.15, 0.015]} c={colors.iron} shadow={false} />)}
      <Pot p={[-0.25, 0.08, 0.02]} s={[0.12, 0.1, 0.12]} c={colors.terracotta} /><Ball p={[-0.25, 0.17, 0.02]} s={0.12} c={colors.flower} />
      <Pot p={[0.25, 0.08, 0.02]} s={[0.12, 0.1, 0.12]} c={colors.terracotta} /><Blob p={[0.25, 0.18, 0.02]} s={0.14} c={colors.foliage} />
    </group>}
  </group>;
}

function Door({ x, facing, color }: { x: number; facing: "front" | "side"; color: string }) {
  const { colors } = useCityTheme();
  return <group position={facing === "front" ? [x, 0, 0] : [0, 0, x]} rotation={facing === "side" ? [0, Math.PI / 2, 0] : undefined}>
    <Box p={[0, 0.44, 0.01]} s={[0.5, 0.88, 0.05]} c={colors.cream} shadow={false} />
    <Box p={[0, 0.4, 0.03]} s={[0.38, 0.78, 0.04]} c={color} shadow={false} />
    <Box p={[0, 0.4, 0.055]} s={[0.012, 0.74, 0.01]} c={shade(color, -0.25)} shadow={false} />
    <Ball p={[0.12, 0.4, 0.06]} s={0.035} c={colors.yellow} shadow={false} />
    <Box p={[0, 0.03, 0.12]} s={[0.6, 0.06, 0.24]} c={colors.stone} />
  </group>;
}

function Awning({ width, color, y, facing, offset = 0 }: { width: number; color: string; y: number; facing: "front" | "side"; offset?: number }) {
  const { colors } = useCityTheme();
  const stripes = Math.max(2, Math.round(width / 0.22));
  const stripe = width / stripes;
  return <group position={facing === "front" ? [offset, y, 0] : [0, y, offset]} rotation={facing === "side" ? [0, Math.PI / 2, 0] : undefined}>
    <group rotation={[0.55, 0, 0]}>
      {Array.from({ length: stripes }, (_, i) => <Box key={i} p={[-width / 2 + stripe * (i + 0.5), 0, 0.3]} s={[stripe, 0.035, 0.62]} c={i % 2 ? colors.cream : color} />)}
    </group>
    {Array.from({ length: stripes }, (_, i) => <Box key={i} p={[-width / 2 + stripe * (i + 0.5), -0.37, 0.53]} s={[stripe, 0.12, 0.02]} c={i % 2 ? colors.cream : color} shadow={false} />)}
  </group>;
}

export type DoorPlacement = { face: "front" | "side"; offset: number };
export function Building({ building, door }: { building: WorldBuilding; door: DoorPlacement }) {
  const city = useCityTheme();
  if (city.name === "Roma") return <RomeBuilding building={building} side={door.face === "side"} />;
  if (building.kind === "stall") return <MarketStall building={building} />;
  if (building.kind === "kiosk") return <Kiosk building={building} />;
  return <TownBuilding building={building} door={door} />;
}

function TownBuilding({ building: b, door }: { building: WorldBuilding; door: DoorPlacement }) {
  const { colors, architecture } = useCityTheme();
  const inset = 0.06, w = b.width - inset * 2, d = b.depth - inset * 2;
  const ground = b.kind === "house" ? architecture.groundFloor : architecture.shopFloor, floor = architecture.upperFloor;
  const height = ground + (b.floors - 1) * floor + 0.18;
  const rise = architecture.roofStyle === "flat" ? 0 : Math.min(1.25, d * 0.3);
  const roof = useMemo(() => roofGeometry(d, rise, w), [d, rise, w]);
  const slope = Math.hypot(d / 2, rise), angle = Math.atan2(rise, d / 2);
  const shop = b.kind !== "house";
  const windows: Record<"front" | "side", ReactNode[]> = { front: [], side: [] };
  for (const facing of ["front", "side"] as const) {
    const span = facing === "front" ? b.width : b.depth;
    for (let floorIndex = 0; floorIndex < b.floors; floorIndex++) {
      for (let column = 0; column < span; column++) {
        const x = column + 0.5 - inset;
        const isDoor = floorIndex === 0 && door.face === facing && Math.abs(x - (door.offset - inset)) < 0.5;
        if (isDoor) continue;
        const y = floorIndex === 0 ? ground * 0.48 : ground + (floorIndex - 1) * floor + floor * 0.52;
        if (floorIndex === 0 && shop) {
          windows[facing].push(<group key={`${facing}-${floorIndex}-${column}`} position={facing === "front" ? [x, ground * 0.42, 0] : [0, ground * 0.42, x]} rotation={facing === "side" ? [0, Math.PI / 2, 0] : undefined}>
            <Box p={[0, 0, 0.01]} s={[0.78, 0.66, 0.05]} c={colors.cream} shadow={false} />
            <Box p={[0, 0, 0.035]} s={[0.66, 0.56, 0.03]} c={colors.glass} emissive={b.kind === "restaurant" ? colors.soil : undefined} shadow={false} />
            <Box p={[0, -0.36, 0.06]} s={[0.84, 0.06, 0.12]} c={shade(b.wall, -0.2)} />
          </group>);
          continue;
        }
        const seed = hash(b.x * 3 + column, b.y + floorIndex * 7 + (facing === "side" ? 13 : 0));
        windows[facing].push(<Window key={`${facing}-${floorIndex}-${column}`} x={x} y={y} facing={facing} flowers={seed > 0.45}
          balcony={facing === "front" && floorIndex === 1 && column === Math.floor(span / 2) && b.width >= 3} shutters={seed > 0.85 ? colors.glass : architecture.shutters} />);
      }
    }
  }
  return <group position={[inset, 0, inset]}>
    <Box p={[w / 2, height / 2, d / 2]} s={[w, height, d]} c={b.wall} />
    <Box p={[w / 2, 0.14, d / 2]} s={[w + 0.04, 0.28, d + 0.04]} c={shade(b.wall, -0.18)} />
    {Array.from({ length: b.floors - 1 }, (_, i) => <Box key={i} p={[w / 2, ground + i * floor - 0.04, d / 2]} s={[w + 0.03, 0.06, d + 0.03]} c={shade(b.wall, 0.35)} shadow={false} />)}
    <Box p={[w / 2, height, d / 2]} s={[w + 0.1, 0.1, d + 0.1]} c={colors.cream} />
    {/* Visible façades: the camera looks from +x/+z. */}
    <group position={[0, 0, d]}>{windows.front}</group>
    <group position={[w, 0, 0]}>{windows.side}</group>
    <group position={door.face === "front" ? [0, 0, d] : [w, 0, 0]}><Door x={door.offset - inset} facing={door.face} color={b.kind === "house" ? colors.foliageDark : colors.wood} /></group>
    {b.awning && <group position={[0, 0, d]}><Awning width={w - 0.1} color={b.awning} y={ground - 0.08} facing="front" offset={w / 2} /></group>}
    {b.awning && b.kind === "restaurant" && <group position={[w, 0, 0]}><Awning width={d - 0.1} color={b.awning} y={ground - 0.08} facing="side" offset={d / 2} /></group>}
    <group position={[0, height + 0.05, 0]}>
      <mesh geometry={roof} material={material(shade(b.wall, -0.06))} castShadow receiveShadow />
      <Box p={[w / 2, rise / 2 + Math.cos(angle) * 0.05, (d * 3) / 4 + Math.sin(angle) * 0.05 + 0.04]} s={[w + 0.3, 0.09, slope + 0.24]} r={[angle, 0, 0]} c={b.roof} />
      <Box p={[w / 2, rise / 2 + Math.cos(angle) * 0.05, d / 4 - Math.sin(angle) * 0.05 - 0.04]} s={[w + 0.3, 0.09, slope + 0.24]} r={[-angle, 0, 0]} c={shade(b.roof, -0.08)} />
      <Box p={[w / 2, rise + 0.07, d / 2]} s={[w + 0.34, 0.1, 0.16]} c={shade(b.roof, -0.2)} />
      <Box p={[w * 0.74, rise * 0.62 + 0.25, d * 0.62]} s={[0.24, 0.62, 0.24]} c={shade(b.wall, -0.1)} />
      <Box p={[w * 0.74, rise * 0.62 + 0.58, d * 0.62]} s={[0.32, 0.06, 0.32]} c={shade(b.roof, -0.2)} />
    </group>
  </group>;
}

function MarketStall({ building: b }: { building: WorldBuilding }) {
  const { colors } = useCityTheme();
  const w = b.width - 0.2, d = b.depth - 0.2;
  const produce = [colors.produce, colors.produce, colors.yellow, colors.foliage, colors.produce, colors.foliage, colors.orange, colors.produce, colors.foliage];
  return <group position={[0.1, 0, 0.1]}>
    {[[0, 0], [w, 0], [0, d], [w, d]].map(([x, z], i) => <Box key={i} p={[x, 1.05, z]} s={[0.07, 2.1, 0.07]} c={colors.wood} />)}
    <Box p={[w / 2, 0.38, d - 0.42]} s={[w - 0.1, 0.76, 0.7]} c={b.wall} />
    <Box p={[w / 2, 0.78, d - 0.42]} s={[w, 0.05, 0.78]} c={shade(b.wall, -0.25)} />
    {produce.map((color, i) => {
      const x = 0.3 + (i % 3) * ((w - 0.6) / 2), row = Math.floor(i / 3);
      return <group key={i} position={[x + (row % 2) * 0.2 - 0.1, 0.86, d - 0.68 + row * 0.24]}>
        <Box s={[0.42, 0.1, 0.2]} c={colors.wood} />
        {[-0.12, 0, 0.12].map(o => <Ball key={o} p={[o, 0.08, 0]} s={color === colors.foliage ? [0.13, 0.08, 0.13] : 0.11} c={color} />)}
      </group>;
    })}
    <Box p={[w - 0.35, 0.95, d - 0.25]} s={[0.22, 0.12, 0.18]} c={colors.paper} />
    <group position={[w / 2, 2.12, d / 2 - 0.1]} rotation={[0.22, 0, 0]}>
      {Array.from({ length: 10 }, (_, i) => <Box key={i} p={[-w / 2 - 0.15 + (w + 0.3) / 10 * (i + 0.5), 0, 0]} s={[(w + 0.3) / 10, 0.05, d + 0.4]} c={i % 2 ? colors.cream : b.awning ?? b.roof} />)}
    </group>
    <Box p={[w / 2, 0.38, 0.25]} s={[w - 0.4, 0.5, 0.3]} c={shade(b.wall, -0.1)} />
  </group>;
}

function Kiosk({ building: b }: { building: WorldBuilding }) {
  const { colors } = useCityTheme();
  const w = b.width - 0.3, d = b.depth - 0.3;
  const covers = [colors.flower, colors.solar, colors.yellow, colors.cream, colors.foliage, colors.flower, colors.orange, colors.iron];
  return <group position={[0.15, 0, 0.15]}>
    <Box p={[w / 2, 0.75, d / 2]} s={[w, 1.5, d]} c={b.wall} />
    <Box p={[w / 2, 1.58, d / 2]} s={[w + 0.36, 0.12, d + 0.36]} c={b.roof} />
    <Box p={[w / 2, 1.68, d / 2]} s={[w - 0.3, 0.1, d - 0.3]} c={shade(b.roof, -0.15)} />
    <Box p={[w / 2, 1.3, d + 0.02]} s={[w - 0.2, 0.22, 0.04]} c={colors.cream} shadow={false} />
    {covers.map((color, i) => <Box key={i} p={[0.3 + (i % 4) * ((w - 0.6) / 3), 0.45 + Math.floor(i / 4) * 0.42, d + 0.04]} s={[0.26, 0.34, 0.03]} c={color} shadow={false} />)}
    {covers.slice(0, 4).map((color, i) => <Box key={i} p={[w + 0.03, 0.6, 0.25 + i * ((d - 0.5) / 3)]} s={[0.03, 0.34, 0.24]} c={color} shadow={false} />)}
    <Box p={[w / 2, 0.92, d + 0.16]} s={[w * 0.5, 0.05, 0.3]} c={shade(b.wall, -0.25)} />
  </group>;
}

/* ---------- Props ---------- */

function Tree({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  const greens = [colors.foliage, colors.foliage, colors.foliageLight];
  return <group rotation={[0, seed * 6, 0]} scale={0.9 + seed * 0.3}>
    <Cyl p={[0, 0.45, 0]} s={[0.14, 0.9, 0.14]} c={colors.wood} />
    <Blob p={[0, 1.25, 0]} s={1.05} c={greens[0]} />
    <Blob p={[0.3, 1.05, 0.2]} s={0.7} c={greens[1]} />
    <Blob p={[-0.25, 1.5, -0.1]} s={0.65} c={greens[2]} />
  </group>;
}
function LemonTree({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  const lemons: V3[] = [[0.3, 1.2, 0.25], [-0.32, 1.05, 0.15], [0.05, 1.45, 0.33], [0.36, 0.98, -0.1], [-0.15, 1.3, 0.35], [0.2, 0.92, 0.36], [-0.36, 1.35, -0.12]];
  return <group rotation={[0, seed * 6, 0]}>
    <Pot p={[0, 0.2, 0]} s={[0.52, 0.4, 0.52]} c={colors.terracotta} />
    <Cyl p={[0, 0.6, 0]} s={[0.09, 0.6, 0.09]} c={colors.wood} />
    <LowBall p={[0, 1.18, 0]} s={0.95} c={colors.foliageDark} />
    {lemons.map((p, i) => <Ball key={i} p={p} s={[0.12, 0.1, 0.1]} c={colors.fruit} />)}
  </group>;
}
function Cypress({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  return <group scale={[1, 0.9 + seed * 0.35, 1]}>
    <Cyl p={[0, 0.15, 0]} s={[0.1, 0.3, 0.1]} c={colors.wood} />
    <Cone p={[0, 1.2, 0]} s={[0.62, 2.1, 0.62]} c={colors.foliageDark} />
    <Cone p={[0.04, 1.75, 0.03]} s={[0.46, 1.3, 0.46]} c={colors.foliage} />
  </group>;
}
function Fountain() {
  const reducedMotion = useReducedMotion();
  const { colors } = useCityTheme();
  const jet = useRef<Group>(null), drops = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reducedMotion || !isVisible(jet.current)) return;
    const t = clock.elapsedTime;
    if (jet.current) jet.current.scale.y = 1 + Math.sin(t * 6) * 0.08;
    drops.current?.children.forEach((child, i) => {
      const k = (t * 0.9 + i / 8) % 1;
      const a = (i / 8) * Math.PI * 2;
      child.position.set(Math.cos(a) * (0.12 + k * 0.42), 1.55 + k * 0.25 - k * k * 0.95, Math.sin(a) * (0.12 + k * 0.42));
    });
  });
  return <group>
    <Oct p={[0, 0.2, 0]} s={[2.3, 0.4, 2.3]} c={colors.stone} />
    <Oct p={[0, 0.41, 0]} s={[2.4, 0.06, 2.4]} c={colors.stone} />
    <Cyl p={[0, 0.36, 0]} s={[2.02, 0.06, 2.02]} c={colors.water} shadow={false} />
    <Cyl p={[0, 0.75, 0]} s={[0.26, 0.8, 0.26]} c={colors.stone} />
    <Oct p={[0, 1.15, 0]} s={[0.95, 0.12, 0.95]} c={colors.stone} />
    <Cyl p={[0, 1.22, 0]} s={[0.8, 0.04, 0.8]} c={colors.water} shadow={false} />
    <Ball p={[0, 1.36, 0]} s={0.2} c={colors.stone} />
    <group ref={jet}><Cyl p={[0, 1.55, 0]} s={[0.05, 0.4, 0.05]} c={colors.waterLight} opacity={0.8} shadow={false} /></group>
    <group ref={drops}>{Array.from({ length: 8 }, (_, i) => <Ball key={i} s={0.06} c={colors.waterLight} opacity={0.85} shadow={false} />)}</group>
  </group>;
}
function Bench() {
  const { colors } = useCityTheme();
  return <group>
    {[-0.08, 0.04, 0.16].map(z => <Box key={z} p={[0, 0.34, z]} s={[0.95, 0.04, 0.1]} c={colors.wood} />)}
    {[0.36, 0.5].map(y => <Box key={y} p={[0, y + 0.08, -0.12]} s={[0.95, 0.08, 0.04]} c={colors.wood} />)}
    {[-0.4, 0.4].map(x => <group key={x}><Box p={[x, 0.17, 0.04]} s={[0.05, 0.34, 0.36]} c={colors.iron} /><Box p={[x, 0.45, -0.14]} s={[0.05, 0.3, 0.04]} c={colors.iron} /></group>)}
  </group>;
}
function Lamp() {
  const { colors } = useCityTheme();
  return <group>
    <Cyl p={[0, 0.06, 0]} s={[0.22, 0.12, 0.22]} c={colors.iron} />
    <Cyl p={[0, 0.95, 0]} s={[0.07, 1.8, 0.07]} c={colors.iron} />
    <Box p={[0, 1.95, 0]} s={[0.2, 0.26, 0.2]} c={colors.cream} emissive={colors.yellow} />
    <Cone p={[0, 2.16, 0]} s={[0.32, 0.18, 0.32]} c={colors.iron} />
  </group>;
}
function Planter({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  return <group rotation={[0, seed * 6, 0]}>
    <Pot p={[0, 0.2, 0]} s={[0.5, 0.4, 0.5]} c={colors.terracotta} />
    <Blob p={[0, 0.5, 0]} s={[0.55, 0.4, 0.55]} c={colors.foliage} />
    {[[0.15, 0.62, 0.1], [-0.12, 0.66, 0.05], [0.02, 0.6, -0.17], [-0.05, 0.7, 0.18]].map((p, i) => <Ball key={i} p={p as V3} s={0.1} c={i % 2 ? colors.orange : colors.flower} />)}
  </group>;
}
function Flowerbed({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  const flowerColors = [colors.yellow, colors.flower, colors.cream, colors.flower, colors.orange];
  return <group>
    <Box p={[0, 0.08, 0]} s={[1.6, 0.16, 0.8]} c={colors.stone} />
    <Box p={[0, 0.15, 0]} s={[1.45, 0.06, 0.65]} c={colors.soil} shadow={false} />
    {Array.from({ length: 12 }, (_, i) => <Ball key={i} p={[-0.6 + (i % 6) * 0.24, 0.24 + hash(i, seed) * 0.06, -0.15 + Math.floor(i / 6) * 0.3]} s={0.13} c={i % 3 === 0 ? colors.foliage : flowerColors[(i + Math.floor(seed * 5)) % flowerColors.length]} />)}
  </group>;
}
function CafeTable({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  return <group rotation={[0, seed * 2, 0]}>
    <Cyl p={[0, 0.25, 0]} s={[0.05, 0.5, 0.05]} c={colors.iron} />
    <Cyl p={[0, 0.52, 0]} s={[0.56, 0.04, 0.56]} c={colors.cream} />
    {[-0.42, 0.42].map(x => <group key={x} position={[x, 0, 0]}><Box p={[0, 0.28, 0]} s={[0.26, 0.04, 0.26]} c={colors.foliageDark} /><Box p={[x > 0 ? 0.12 : -0.12, 0.44, 0]} s={[0.03, 0.3, 0.26]} c={colors.foliageDark} />{[[-0.1, -0.1], [0.1, 0.1], [-0.1, 0.1], [0.1, -0.1]].map(([a, b], i) => <Box key={i} p={[a, 0.13, b]} s={[0.025, 0.26, 0.025]} c={colors.iron} shadow={false} />)}</group>)}
    <Cyl p={[0, 1, 0]} s={[0.035, 1.05, 0.035]} c={colors.cream} />
    <mesh geometry={UMBRELLA} material={material(seed > 0.5 ? colors.flower : colors.solar)} position={[0, 1.55, 0]} scale={[1.5, 0.38, 1.5]} castShadow />
    <Ball p={[0, 0.58, 0.1]} s={[0.1, 0.06, 0.1]} c={colors.cream} />
  </group>;
}
function Vespa() {
  const { colors } = useCityTheme();
  return <group>
    {[-0.36, 0.36].map(x => <Cyl key={x} p={[x, 0.15, 0]} s={[0.3, 0.09, 0.3]} r={[Math.PI / 2, 0, Math.PI / 2]} c={colors.iron} />)}
    <Capsule p={[0.12, 0.38, 0]} s={[0.34, 0.24, 0.34]} r={[0, 0, Math.PI / 2]} c={colors.solar} />
    <Box p={[-0.32, 0.5, 0]} s={[0.1, 0.55, 0.3]} c={colors.solar} />
    <Box p={[0.15, 0.58, 0]} s={[0.42, 0.08, 0.22]} c={colors.wood} />
    <Box p={[-0.36, 0.8, 0]} s={[0.05, 0.08, 0.46]} c={colors.paper} />
    <Ball p={[-0.39, 0.72, 0]} s={0.1} c={colors.cream} emissive={colors.cream} />
  </group>;
}
function Crates({ seed }: { seed: number }) {
  const { colors } = useCityTheme();
  return <group rotation={[0, seed * 3, 0]}>
    {[[0, 0, colors.produce], [0.36, 0.08, colors.yellow], [0.15, 0.32, colors.foliage]].map(([x, z, color], i) => <group key={i} position={[x as number, i === 2 ? 0.24 : 0, z as number]}>
      <Box p={[0, 0.12, 0]} s={[0.34, 0.24, 0.26]} c={colors.wood} />
      {[-0.08, 0.08].map(o => <Ball key={o} p={[o, 0.27, 0]} s={0.11} c={color as string} />)}
    </group>)}
  </group>;
}
function Pigeons({ seed }: { seed: number }) {
  const reducedMotion = useReducedMotion();
  const { colors } = useCityTheme();
  const flock = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (reducedMotion || !isVisible(flock.current)) return;
    flock.current?.children.forEach((bird, i) => {
      const t = clock.elapsedTime * (1.2 + i * 0.2) + i * 3 + seed * 10;
      bird.position.y = Math.max(0, Math.sin(t * 2.4)) * 0.05;
      bird.rotation.y = Math.sin(t * 0.3) * 2;
      (bird.children[1] as Group).rotation.x = Math.max(0, Math.sin(t * 3)) * 0.8;
    });
  });
  return <group ref={flock}>{[[0, 0], [0.4, 0.25], [-0.3, 0.35], [0.15, -0.35]].map(([x, z], i) => <group key={i} position={[x, 0, z]}>
    <Ball p={[0, 0.1, 0]} s={[0.14, 0.12, 0.2]} c={i % 2 ? colors.paper : colors.paper} />
    <group position={[0, 0.17, 0.08]}><Ball s={0.09} c={colors.paper} /><Ball p={[0, -0.01, 0.05]} s={[0.03, 0.02, 0.04]} c={colors.orange} shadow={false} /></group>
  </group>)}</group>;
}

export function Prop({ prop }: { prop: WorldProp }) {
  const city = useCityTheme();
  if (city.name === "Roma") return <RomeProp prop={prop} />;
  const seed = hash(prop.x, prop.y);
  const rotation: V3 = [0, -(prop.turn ?? 0) * Math.PI / 2, 0];
  const node = (() => {
    switch (prop.kind) {
      case "tree": return <Tree seed={seed} />;
      case "lemonTree": return <LemonTree seed={seed} />;
      case "cypress": return <Cypress seed={seed} />;
      case "fountain": return <Fountain />;
      case "bench": return <Bench />;
      case "lamp": return <Lamp />;
      case "planter": return <Planter seed={seed} />;
      case "flowerbed": return <Flowerbed seed={seed} />;
      case "cafeTable": return <CafeTable seed={seed} />;
      case "vespa": return <Vespa />;
      case "crates": return <Crates seed={seed} />;
      case "pigeons": return <Pigeons seed={seed} />;
    }
  })();
  return <group position={[prop.x, 0, prop.y]} rotation={rotation} scale={prop.scale ?? 1}>{node}</group>;
}

/** Shallow roof boxes and low-resolution foliage share the existing geometry cache. */
export function RooftopPlanter() {
  const { colors } = useCityTheme();
  return <group>
    <Box p={[0, 0.12, 0]} s={[1.3, 0.24, 0.5]} c={colors.terracotta} />
    <Box p={[0, 0.25, 0]} s={[1.15, 0.03, 0.38]} c={colors.soil} />
    {[-0.4, 0, 0.4].map((x, i) => <Blob key={x} p={[x, 0.4, 0]} s={[0.55, 0.45, 0.5]} c={i % 2 ? colors.foliageDark : colors.foliage} />)}
  </group>;
}
