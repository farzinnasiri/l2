"use client";

import { memo, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Box3, Color, Float32BufferAttribute, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type InstancedMesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { WorldPoint } from "../../world";
import { withSightFade } from "./sight-fade";

export type ChunkBounds = { x: number; y: number; width: number; depth: number };
export const SCENE_BUDGET = { calls: 300, triangles: 500_000, animated: 24, shadowCasters: 80, detailDistance: 42, farDistance: 75, animationDistance: 22 };

/** Bake static authored meshes, preserving color/emission/shadow policy, into a few draw calls. */
export function mergeStatic(source: Group, { sightFade = true }: { sightFade?: boolean } = {}) {
  const buckets = new Map<string, { material: MeshStandardMaterial; geometries: BufferGeometry[]; shadow: boolean }>();
  source.updateWorldMatrix(true, true);
  const inverse = source.matrixWorld.clone().invert(), transform = new Matrix4(), instance = new Matrix4(), tint = new Color();
  source.traverse(object => {
    if (!(object instanceof Mesh) || Array.isArray(object.material) || !(object.material instanceof MeshStandardMaterial)) return;
    const mesh = object as Mesh & Partial<InstancedMesh>, mat = object.material;
    const key = [mat.transparent ? mat.uuid : "opaque", mat.map?.uuid ?? "", mat.emissive.getHex(), mat.emissiveIntensity, mat.roughness, mat.metalness, mat.flatShading, mat.side, mesh.castShadow].join(":");
    if (!buckets.has(key)) {
      const material = sightFade ? withSightFade(mat.clone()) : mat.clone(); material.color.set("#fff"); material.vertexColors = true;
      buckets.set(key, { material, geometries: [], shadow: mesh.castShadow });
    }
    const bucket = buckets.get(key)!;
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count! : 1); i++) {
      transform.multiplyMatrices(inverse, mesh.matrixWorld);
      tint.copy(mat.color);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt!(i, instance); transform.multiply(instance);
        if (mesh.instanceColor) { const color = new Color(); mesh.getColorAt!(i, color); tint.multiply(color); }
      }
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(transform);
      const count = geometry.getAttribute("position").count, colors = new Float32Array(count * 3), original = geometry.getAttribute("color");
      for (let v = 0; v < count; v++) { colors[v * 3] = tint.r * (original?.getX(v) ?? 1); colors[v * 3 + 1] = tint.g * (original?.getY(v) ?? 1); colors[v * 3 + 2] = tint.b * (original?.getZ(v) ?? 1); }
      // Textured materials keep their UVs; everything else is position, normal and vertex color only.
      for (const attribute of Object.keys(geometry.attributes)) if (attribute !== "position" && attribute !== "normal" && !(attribute === "uv" && mat.map)) geometry.deleteAttribute(attribute);
      geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
      if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
      geometry.clearGroups(); bucket.geometries.push(geometry);
    }
  });
  const result = new Group();
  for (const { material, geometries, shadow } of buckets.values()) {
    const geometry = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    if (!geometry) { material.dispose(); continue; }
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material); mesh.castShadow = shadow; mesh.receiveShadow = true;
    result.add(mesh);
  }
  return result;
}

function contentSignature(source: Group) {
  const parts: string[] = [];
  source.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const m = object.matrixWorld.elements, instanced = object as Mesh & Partial<InstancedMesh>;
    parts.push(`${object.geometry.uuid}:${(object.material as { uuid: string }).uuid}:${instanced.count ?? 1}:${instanced.instanceMatrix?.version ?? 0}:${m[12].toFixed(2)},${m[13].toFixed(2)},${m[14].toFixed(2)}`);
  });
  return parts.join("|");
}

function disposeBaked(holder: Group, baked: Group) {
  holder.remove(baked);
  baked.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
}

/** Static contents only. Moving objects belong in a separate NearbyAnimation group. */
export const SceneChunk = memo(function SceneChunk({ id, bounds, positionRef, coarse, children }: {
  id: string; bounds: ChunkBounds; positionRef: RefObject<WorldPoint>; coarse?: ReactNode; children: ReactNode;
}) {
  const root = useRef<Group>(null), source = useRef<Group>(null), detail = useRef<Group>(null), silhouette = useRef<Group>(null);
  const box = useMemo(() => new Box3(new Vector3(bounds.x - 1, -1, bounds.y - 1), new Vector3(bounds.x + bounds.width + 1, 18, bounds.y + bounds.depth + 1)), [bounds]);
  const scratch = useMemo(() => ({ frustum: new Frustum(), matrix: new Matrix4(), point: new Vector3() }), []);
  // React hands the chunk new children whenever an ancestor re-renders (entering a conversation, say).
  // Re-bake only when the authored meshes actually changed, judged by a cheap content signature.
  const bakedRef = useRef<{ signature: string; group: Group } | null>(null);
  useLayoutEffect(() => {
    const src = source.current!, holder = detail.current!;
    src.matrixWorldAutoUpdate = true; src.updateMatrixWorld(true);
    const signature = contentSignature(src);
    if (bakedRef.current?.signature !== signature) {
      if (bakedRef.current) disposeBaked(holder, bakedRef.current.group);
      const baked = mergeStatic(src);
      holder.add(baked);
      // Static world: compute matrices once. The hidden authoring copy never needs them again.
      baked.updateMatrixWorld(true);
      baked.traverse(o => { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; });
      box.union(new Box3().setFromObject(holder));
      bakedRef.current = { signature, group: baked };
    }
    src.matrixWorldAutoUpdate = false;
  });
  useLayoutEffect(() => {
    const holder = detail.current!;
    return () => { if (bakedRef.current) disposeBaked(holder, bakedRef.current.group); bakedRef.current = null; };
  }, []);
  useFrame(({ camera }) => {
    const p = positionRef.current;
    const distance = box.distanceToPoint(scratch.point.set(p.x, 0, p.y));
    scratch.frustum.setFromProjectionMatrix(scratch.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const visible = distance < SCENE_BUDGET.farDistance && scratch.frustum.intersectsBox(box);
    root.current!.visible = visible;
    detail.current!.visible = distance < SCENE_BUDGET.detailDistance || !coarse;
    silhouette.current!.visible = !detail.current!.visible;
    root.current!.userData.lod = visible ? detail.current!.visible ? "detail" : "coarse" : "culled";
  }, -2);
  return <group ref={root} name={`scene-chunk:${id}`}>
    <group ref={source} name="life-source" visible={false}>{children}</group>
    <group ref={detail} />
    <group ref={silhouette}>{coarse}</group>
  </group>;
});

/** Visible nearby assemblies animate; children can cheaply check their parent's visibility. */
export function NearbyAnimation({ at, positionRef, children }: { at: WorldPoint; positionRef: RefObject<WorldPoint>; children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(() => { const p = positionRef.current; group.current!.visible = Math.hypot(p.x - at.x, p.y - at.y) < SCENE_BUDGET.animationDistance; }, -2);
  return <group ref={group} userData={{ animated: true }}>{children}</group>;
}

export function isVisible(object: { visible: boolean; parent: { visible: boolean; parent: unknown } | null } | null): boolean {
  let current = object;
  while (current) { if (!current.visible) return false; current = current.parent as typeof object; }
  return true;
}
