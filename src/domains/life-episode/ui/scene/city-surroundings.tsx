"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, PlaneGeometry, ShaderMaterial, type Mesh } from "three";
import type { NeighborhoodWorld } from "../../world";
import { DistrictBackdrop } from "./district-backdrop";

const SKY = new PlaneGeometry(2, 2);

/** A camera-direction sky gradient meets the ground fog at the actual horizon. */
export function CitySky({ world }: { world: NeighborhoodWorld }) {
  const skyRef = useRef<Mesh>(null);
  const sky = useMemo(() => new ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { sky: { value: new Color(world.city.colors.sky) }, horizon: { value: new Color(world.city.colors.horizon) }, cameraWorld: { value: null }, inverseProjection: { value: null } },
    vertexShader: `uniform mat4 cameraWorld; uniform mat4 inverseProjection; varying vec3 ray;
      void main() { ray = mat3(cameraWorld) * (inverseProjection * vec4(position.xy, 1., 1.)).xyz; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: `uniform vec3 sky; uniform vec3 horizon; varying vec3 ray;
      void main() { float elevation = normalize(ray).y; gl_FragColor = vec4(mix(horizon, sky, smoothstep(0., .035, elevation)), 1.);
      #include <colorspace_fragment>
      }`,
  }), [world]);
  useFrame(({ camera }) => { const shader = skyRef.current?.material as ShaderMaterial | undefined; if (shader) { shader.uniforms.cameraWorld.value = camera.matrixWorld; shader.uniforms.inverseProjection.value = camera.projectionMatrixInverse; } });
  return <mesh ref={skyRef} geometry={SKY} material={sky} frustumCulled={false} renderOrder={-1000} />;
}

/** The backdrop consumes the same city pack as the playable streets. */
export function CitySurroundings({ world }: { world: NeighborhoodWorld }) {
  return <DistrictBackdrop world={world} />;
}
