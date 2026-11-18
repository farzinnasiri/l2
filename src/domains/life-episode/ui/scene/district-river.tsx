"use client";

import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, MeshStandardMaterial, ShaderMaterial, UniformsLib, UniformsUtils, type Mesh } from "three";
import type { NeighborhoodWorld, WorldPoint } from "../../world";
import { bakeDistrictParts } from "./district-geometry";
import type { LandmarkPart } from "./district-layout";

const WATER = new BoxGeometry(1, 1, 1);
const STONE = new MeshStandardMaterial({ color: "#fff", vertexColors: true, roughness: 1, flatShading: true });

export function DistrictRiver({ world, positionRef, reducedMotion }: { world: NeighborhoodWorld; positionRef: RefObject<WorldPoint>; reducedMotion: boolean }) {
  const waterRef = useRef<Mesh>(null);
  const geometry = useMemo(() => {
    const r = world.river;
    if (!r || world.city.name === "Roma") return null;
    const c = world.city.colors, parts: LandmarkPart[] = [], x = r.x - 0.5, y = r.y - 0.5;
    const box = (p: LandmarkPart["p"], s: LandmarkPart["s"], color: string) => parts.push({ p, s, color, shape: "box", mode: "physical" });
    for (const bank of [x - 0.25, x + r.width + 0.25]) {
      for (let row = 0; row < 4; row++) for (let i = 0; i < Math.ceil(r.depth / 4); i++) {
        const depth = Math.min(4, r.depth - i * 4);
        box([bank, r.waterLevel + (row + 0.5) * r.wallHeight / 4, y + i * 4 + depth / 2], [0.5, r.wallHeight / 4 - 0.025, depth - 0.035], (row + i) % 3 ? c.stone : c.cream);
      }
      box([bank, 0.18, y + r.depth / 2], [0.82, 0.18, r.depth], c.cream);
    }
    box([x + r.lowerWalkwayWidth / 2, r.waterLevel + 0.65, y + r.depth / 2], [r.lowerWalkwayWidth, 0.25, r.depth], c.warmPaving);
    if (r.stairsAt !== undefined) for (let i = 0; i < 8; i++) box([x - 1.35 + i * 0.23, -i * 0.22, r.stairsAt], [0.25, 0.22, 1.4], c.cream);
    return bakeDistrictParts(parts);
  }, [world]);
  const surface = useMemo(() => new ShaderMaterial({
    fog: true, uniforms: UniformsUtils.merge([UniformsLib.fog, { water: { value: new Color(world.city.colors.water) }, light: { value: new Color(world.city.colors.waterLight) }, time: { value: 0 } }]),
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      varying vec3 point;
      void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.);point=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform vec3 water;uniform vec3 light;uniform float time;varying vec3 point;
      void main(){float ripple=pow(.5+.5*sin(point.z*8.+point.x*3.-time*.5),16.)*.12;gl_FragColor=vec4(mix(water,light,ripple),1.);
      #include <fog_fragment>
      #include <colorspace_fragment>
      }`,
  }), [world]);
  useLayoutEffect(() => () => { geometry?.dispose(); surface.dispose(); }, [geometry, surface]);
  useFrame(({ clock }) => {
    const r = world.river, p = positionRef.current, mesh = waterRef.current;
    if (!r || !mesh || reducedMotion || Math.abs(p.x - r.x - r.width / 2) > 30 || p.y < r.y - 25) return;
    (mesh.material as ShaderMaterial).uniforms.time.value = clock.elapsedTime;
  });
  const r = world.river;
  if (!r) return null;
  return <group name="sunken-river">
    {geometry && <mesh geometry={geometry} material={STONE} receiveShadow />}
    <mesh ref={waterRef} geometry={WATER} material={surface} position={[r.x - 0.5 + r.width / 2, r.waterLevel, r.y - 0.5 + r.depth / 2]} scale={[r.width, 0.08, r.depth]} />
  </group>;
}
