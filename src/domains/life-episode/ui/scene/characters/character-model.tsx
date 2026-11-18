"use client";

import { Suspense, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { AnimationClip, AnimationMixer, AnimationUtils, LoopOnce, LoopRepeat, SkinnedMesh, Vector3, type AnimationAction, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CutoutCharacter, preloadCutoutCharacters } from "./cutout-character";
import type { CharacterLook, CharacterModelId } from "../../../world";

export const CAST_IDS = ["player", "rita", "davide", "chiara", "bruno", "giulia", "nino", "leo", "ada", "elena", "headphones", "businesswoman"] as const;
export type CastId = CharacterModelId;
export const AUTHORED_WALK_SPEED = 3.0;
export const CHARACTER_ACTIONS = ["idle", "walk", "talk", "listen", "wave", "wrist_check"] as const;
export type CharacterAction = typeof CHARACTER_ACTIONS[number];
export type CharacterModelMotion = { walking: boolean; talking: boolean; speed?: number; projecting?: boolean; action?: CharacterAction };
export type CharacterModelProps = {
  castId?: CastId;
  look?: CharacterLook;
  motionRef?: RefObject<CharacterModelMotion>;
  phase?: number;
  scale?: number;
  wristRef?: RefObject<Object3D | null>;
  paused?: boolean;
  reducedMotion?: boolean;
  action?: CharacterAction;
  children?: ReactNode;
};

/** Existing look signatures select the approved cast; the GLB owns its palette. */
function castForLook(look?: CharacterLook): CastId {
  if (look?.model) return look.model;
  if (look?.backpack) return "player";
  if (look?.apron) return "rita";
  if (look?.hairStyle === "bun") return "giulia";
  if (look?.hairStyle === "long") return "chiara";
  if (look?.hat) return /^#(d8|c9)/i.test(look.hair) ? "bruno" : "davide";
  return "davide";
}

/** R3F's URL cache shares buffers/materials; each instance gets its own skeleton/mixer. */
export function preloadCharacters() {
  if (typeof window !== "undefined" && cutoutPreview()) { preloadCutoutCharacters(); return; }
  for (const id of CAST_IDS) useLoader.preload(GLTFLoader, `/life/characters/${id}.glb`);
}

const subscribePreview = () => () => {};
const cutoutPreview = () => process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).get("characters") === "cutout";
export function CharacterModel(props: CharacterModelProps) {
  const preview = useSyncExternalStore(subscribePreview, cutoutPreview, () => false);
  if (preview) return <CutoutCharacter {...props} />;
  return <Suspense fallback={null}><LoadedCharacter {...props} /></Suspense>;
}

function LoadedCharacter({ castId, look, motionRef, phase = 0, scale = 1, wristRef, paused = false, reducedMotion: reduceOverride, action, children }: CharacterModelProps) {
  const preference = useReducedMotion();
  const reduced = reduceOverride ?? Boolean(preference);
  const id = castId ?? castForLook(look);
  const gltf = useLoader(GLTFLoader, `/life/characters/${id}.glb`);
  const instance = useMemo(() => {
    const root = clone(gltf.scene);
    const meshes: SkinnedMesh[] = [];
    root.traverse(object => {
      if (object instanceof SkinnedMesh) { object.castShadow = !(Array.isArray(object.material) ? object.material : [object.material]).some(material => material.name === "Wrist cyan emission"); object.receiveShadow = true; object.frustumCulled = false; meshes.push(object); }
    });
    const mixer = new AnimationMixer(root);
    const actions = new Map<CharacterAction | "breathing", AnimationAction>();
    return { root, mixer, actions, meshes, socket: root.getObjectByName("wrist_socket"), position: new Vector3(), previous: new Vector3() };
  }, [gltf]);

  const playback = useRef({ current: "idle" as CharacterAction, measured: false, elapsed: 0, reduced: false });
  useEffect(() => {
    resources.current = instance;
    playback.current.measured = false;
    for (const clip of gltf.animations) {
      const name = clip.name as CharacterAction;
      const value = instance.mixer.clipAction(clip);
      value.setLoop(["wave", "talk", "wrist_check"].includes(name) ? LoopOnce : LoopRepeat, Infinity);
      value.clampWhenFinished = true;
      instance.actions.set(name, value);
    }
    const idle = gltf.animations.find(clip => clip.name === "idle");
    if (idle) {
      const breath = new AnimationClip("breathing", idle.duration, idle.tracks.filter(track => track.name === "chest.scale").map(track => track.clone()));
      if (breath.tracks.length) instance.actions.set("breathing", instance.mixer.clipAction(AnimationUtils.makeClipAdditive(breath)).play());
    }
    const initial = instance.actions.get("idle");
    if (initial) { initial.play(); initial.time = ((phase % initial.getClip().duration) + initial.getClip().duration) % initial.getClip().duration; }
    playback.current.current = "idle";
    instance.mixer.update(0);
    if (wristRef) wristRef.current = instance.socket ?? null;
    return () => {
      if (wristRef && wristRef.current === instance.socket) wristRef.current = null;
      instance.mixer.stopAllAction(); instance.mixer.uncacheRoot(instance.root);
      for (const mesh of instance.meshes) mesh.skeleton.dispose();
      // Geometries and materials belong to the loader cache, never this clone.
    };
  }, [instance, wristRef, gltf, phase]);

  const resources = useRef(instance);
  useFrame((_, delta) => {
    const instance = resources.current;
    const motion = motionRef?.current;
    let desired = action ?? motion?.action ?? (motion?.projecting ? "wrist_check" : motion?.walking ? "walk" : motion?.talking ? "talk" : "idle");
    if (reduced && desired !== "wrist_check") desired = "listen";
    const dt = Math.min(delta, .05);
    instance.root.getWorldPosition(instance.position);
    const speed = motion?.speed ?? (playback.current.measured && dt > 0 ? instance.position.distanceTo(instance.previous) / dt : AUTHORED_WALK_SPEED * scale);
    instance.previous.copy(instance.position); playback.current.measured = true;
    if (paused) return;
    if (desired !== playback.current.current) {
      const old = instance.actions.get(playback.current.current), next = instance.actions.get(desired);
      if (next) {
        next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
        if (reduced) { old?.stop(); next.time = desired === "wrist_check" ? next.getClip().duration : 0; }
        else if (old) next.crossFadeFrom(old, .18, false);
        playback.current.current = desired;
      }
    }
    // Enabling reduced motion midway through the same wrist action must still
    // settle it; otherwise the hand freezes halfway through raising the call.
    if (reduced && !playback.current.reduced) {
      const settled = instance.actions.get(desired);
      for (const [name, value] of instance.actions) {
        if (name !== desired && name !== "breathing") value.stop();
      }
      if (settled) {
        settled.reset().stopFading().setEffectiveWeight(1).play();
        settled.time = desired === "wrist_check" ? settled.getClip().duration : 0;
      }
    }
    playback.current.reduced = reduced;
    const walking = instance.actions.get("walk");
    // An explicit lab walk has no translating parent. Game instances measure actual movement.
    if (walking) walking.timeScale = action === "walk" ? (motion?.speed ?? AUTHORED_WALK_SPEED * scale) / (AUTHORED_WALK_SPEED * scale) : speed / (AUTHORED_WALK_SPEED * scale);
    instance.actions.get("breathing")?.setEffectiveWeight(reduced || desired === "idle" || desired === "listen" ? 0 : 1);
    instance.mixer.update(reduced ? 0 : dt);
    if (!reduced) playback.current.elapsed += dt;
    for (const mesh of instance.meshes) {
      const index = mesh.morphTargetDictionary?.open;
      if (index !== undefined && mesh.morphTargetInfluences) {
        const target = !reduced && (motion?.talking || action === "talk") ? .25 + .65 * Math.abs(Math.sin(playback.current.elapsed * 12)) : 0;
        // Three owns these mutable morph buffers outside React.
        // eslint-disable-next-line react-hooks/immutability
        mesh.morphTargetInfluences[index] += (target - mesh.morphTargetInfluences[index]) * Math.min(1, dt / .08);
      }
    }
  });

  return <group scale={scale}><primitive object={instance.root} dispose={null} />{children}</group>;
}
