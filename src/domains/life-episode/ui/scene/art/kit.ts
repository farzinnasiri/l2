"use client";

import { Float32BufferAttribute, Mesh, MeshStandardMaterial, type BufferGeometry, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type KitPart = { geometry: BufferGeometry; material: MeshStandardMaterial };
export type WorldKit = ReadonlyMap<string, readonly KitPart[]>;
let loaded: WorldKit | undefined;
let pending: Promise<void> | undefined;
let failure: Error | undefined;

/** Decode once. Float attributes are required before applying the quantized node's decode scale. */
export function decodeKit(scene: Group): WorldKit {
  const assets = new Map<string, KitPart[]>();
  scene.updateMatrixWorld(true);
  for (const root of scene.children) {
    const parts: KitPart[] = [];
    root.traverse(object => {
      if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return;
      const geometry = object.geometry.clone();
      for (const name of ["position", "normal", "color"]) {
        const source = geometry.getAttribute(name);
        if (!source) throw new Error(`World kit ${root.name} has no ${name} attribute`);
        const values = new Float32Array(source.count * source.itemSize);
        for (let i = 0; i < source.count; i++) for (let c = 0; c < source.itemSize; c++) values[i * source.itemSize + c] = source.getComponent(i, c);
        geometry.setAttribute(name, new Float32BufferAttribute(values, source.itemSize));
      }
      geometry.applyMatrix4(object.matrixWorld);
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      object.material.depthWrite = !object.material.transparent;
      object.material.vertexColors = true;
      parts.push({ geometry, material: object.material });
    });
    if (parts.length) assets.set(root.name, parts);
  }
  return assets;
}

/** Suspense resource shared across every building, chunk and animated fleet. No per-instance loads. */
export function readKit(): WorldKit {
  if (failure) throw failure;
  if (loaded) return loaded;
  pending ??= new GLTFLoader().loadAsync("/life/world/kit.glb").then(gltf => {
    loaded = decodeKit(gltf.scene);
  }).catch(error => { failure = error instanceof Error ? error : new Error(String(error)); });
  throw pending;
}

export function kitParts(id: string): readonly KitPart[] {
  const parts = readKit().get(id);
  if (!parts) throw new Error(`Unknown world kit asset: ${id}`);
  return parts;
}
