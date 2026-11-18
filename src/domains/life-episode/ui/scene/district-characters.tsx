"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { Group, Mesh, MeshStandardMaterial } from "three";
import { Chibi } from "./pieces";
import { mergeStatic } from "./scene-chunks";

/** Bake static pieces within each animated joint, retaining the existing rig and wrist socket. */
export function BatchedChibi(props: ComponentProps<typeof Chibi>) {
  const rootRef = useRef<Group>(null);
  useLayoutEffect(() => {
    const joints: Group[] = [], baked: Group[] = [], originals: Mesh[] = [];
    rootRef.current!.traverse(o => { if (o instanceof Group) joints.push(o); });
    for (const joint of joints) {
      const pieces = joint.children.filter((o): o is Mesh => o instanceof Mesh && o.name !== "character-mouth" && o.material instanceof MeshStandardMaterial && !o.material.transparent);
      if (pieces.length < 2) continue;
      const source = new Group();
      for (const piece of pieces) { const copy = piece.clone(); copy.visible = true; source.add(copy); }
      const assembly = mergeStatic(source, { sightFade: false });
      joint.add(assembly); baked.push(assembly);
      for (const piece of pieces) { piece.visible = false; originals.push(piece); }
    }
    return () => {
      originals.forEach(mesh => { mesh.visible = true; });
      baked.forEach(group => { group.removeFromParent(); group.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } }); });
    };
  }, [props.look]);
  return <group ref={rootRef}><Chibi {...props} /></group>;
}
