"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AdditiveBlending, BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, Group, MeshBasicMaterial, NormalBlending, Quaternion, RingGeometry, Vector3, type Object3D } from "three";

export type WristProjectionProps = {
  projecting: boolean;
  wristRef: RefObject<Object3D | null>;
  /** World-space focus shared with the coordinator's DOM anchor resolver. */
  focusRef?: RefObject<Vector3>;
  paused?: boolean;
  reducedMotion?: boolean;
};

/** Three submissions, no refraction or shells; world cyan is independent of UI accent. */
export function WristProjection({ projecting, wristRef, focusRef, paused = false, reducedMotion: reduceOverride }: WristProjectionProps) {
  const preference = useReducedMotion();
  const reduced = reduceOverride ?? Boolean(preference);
  const group = useRef<Group>(null), disc = useRef<Group>(null);
  const state = useMemo(() => {
    const beam = new BufferGeometry(); beam.setAttribute("position", new Float32BufferAttribute(new Float32Array(9), 3));
    const light = (opacity: number, additive = false) => {
      const material = new MeshBasicMaterial({ color: "#55d9f2", transparent: true, opacity, blending: additive ? AdditiveBlending : NormalBlending, side: DoubleSide, depthWrite: false, toneMapped: false });
      material.forceSinglePass = true;
      return material;
    };
    return { beam, circle: new CircleGeometry(.36, 48), ring: new RingGeometry(.353, .361, 48), beamMaterial: light(0, true), discMaterial: light(0), rimMaterial: light(0), wrist: new Vector3(), head: new Vector3(), center: new Vector3(), right: new Vector3(), up: new Vector3(), edge: new Vector3(), inverse: new Quaternion(), reveal: 0 };
  }, []);
  useEffect(() => () => { state.beam.dispose(); state.circle.dispose(); state.ring.dispose(); state.beamMaterial.dispose(); state.discMaterial.dispose(); state.rimMaterial.dispose(); }, [state]);
  const resources = useRef(state);
  useFrame(({ camera }, delta) => {
    const state = resources.current;
    if (!group.current || !disc.current || !wristRef.current || paused) return;
    const target = projecting ? .24 : 0;
    state.reveal = reduced ? target : state.reveal + Math.sign(target - state.reveal) * Math.min(Math.abs(target - state.reveal), Math.min(delta, .05) * (projecting ? 1 : 1.5));
    group.current.visible = state.reveal > 0;
    wristRef.current.updateWorldMatrix(true, false); wristRef.current.getWorldPosition(state.wrist);
    state.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (focusRef) state.center.copy(focusRef.current);
    else {
      // Until the coordinator supplies its resolved focus, project away from the face
      // on whichever side the anatomical right wrist occupies in this camera.
      let ancestor: Object3D | null = wristRef.current.parent;
      while (ancestor && !ancestor.getObjectByName("head")) ancestor = ancestor.parent;
      const head = ancestor?.getObjectByName("head");
      let side = 1;
      if (head) { head.getWorldPosition(state.head); side = state.head.sub(state.wrist).dot(state.right) > 0 ? -1 : 1; }
      state.center.copy(state.wrist).addScaledVector(state.right, .58 * side).y += .45;
    }
    // Accept any parent transform; all inputs are world-space.
    group.current.updateWorldMatrix(true, false);
    group.current.worldToLocal(state.wrist); group.current.worldToLocal(state.center);
    group.current.getWorldQuaternion(state.inverse).invert();
    disc.current.quaternion.copy(state.inverse).multiply(camera.quaternion); disc.current.position.copy(state.center);
    state.edge.copy(state.right).applyQuaternion(state.inverse).multiplyScalar(.26);
    state.up.set(0, 1, 0).applyQuaternion(camera.quaternion).applyQuaternion(state.inverse).multiplyScalar(-.24);
    const positions = state.beam.getAttribute("position");
    positions.setXYZ(0, state.wrist.x, state.wrist.y, state.wrist.z);
    positions.setXYZ(1, state.center.x + state.edge.x + state.up.x, state.center.y + state.edge.y + state.up.y, state.center.z + state.edge.z + state.up.z);
    positions.setXYZ(2, state.center.x - state.edge.x + state.up.x, state.center.y - state.edge.y + state.up.y, state.center.z - state.edge.z + state.up.z);
    positions.needsUpdate = true;
    state.beamMaterial.opacity = .10 * Math.max(0, Math.min(1, (state.reveal - .08) / .10));
    const discAlpha = Math.max(0, Math.min(1, (state.reveal - .12) / .12));
    state.discMaterial.opacity = .08 * discAlpha; state.rimMaterial.opacity = .8 * discAlpha;
  });
  return <group ref={group} visible={false}>
    <mesh geometry={state.beam} material={state.beamMaterial} frustumCulled={false} />
    <group ref={disc}><mesh geometry={state.circle} material={state.discMaterial} /><mesh geometry={state.ring} material={state.rimMaterial} /></group>
  </group>;
}
