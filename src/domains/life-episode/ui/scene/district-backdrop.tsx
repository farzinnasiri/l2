"use client";

import { useLayoutEffect, useMemo } from "react";
import { MeshStandardMaterial } from "three";
import type { NeighborhoodWorld } from "../../world";
import { bakeDistrictParts } from "./district-geometry";
import { landmarkParts, type LandmarkPart } from "./district-layout";

const PAINT = new MeshStandardMaterial({ color: "#fff", vertexColors: true, roughness: 1, flatShading: true });

/** Pack-authored silhouettes share one coarse physical batch. The ground has a real channel cut. */
export function DistrictBackdrop({ world }: { world: NeighborhoodWorld }) {
  const geometry = useMemo(() => {
    const parts: LandmarkPart[] = [], c = world.city.colors, river = world.river;
    const floor = (x: number, y: number, width: number, depth: number, height = -0.38) => parts.push({ shape: "box", mode: "physical", color: c.stone, p: [x + width / 2, height, y + depth / 2], s: [width, 0.2, depth] });
    if (river) {
      const x = river.x - 0.5, y = river.y - 0.5;
      floor(-1000, -1000, 1000 + x, 2000); floor(x + river.width, -1000, 1000 - x - river.width, 2000);
      floor(x, -1000, river.width, y + 1000); floor(x, y + river.depth, river.width, 1000 - y - river.depth);
      floor(x, y, river.width, river.depth, river.waterLevel - 0.8);
    } else floor(-1000, -1000, 2000, 2000);
    // Rome's skyline is placed from the Blender kit inside cullable SceneChunks.
    if (world.city.name !== "Roma") for (const item of world.skyline ?? []) parts.push(...landmarkParts(world, item));
    return bakeDistrictParts(parts.filter(p => p.mode === "physical"));
  }, [world]);
  useLayoutEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh name="district-backdrop" geometry={geometry} material={PAINT} receiveShadow />;
}
