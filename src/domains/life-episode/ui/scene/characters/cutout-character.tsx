"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3, type Scene, type Texture } from "three";
import type { CharacterLook, CharacterModelId } from "../../../world";
import type { CharacterModelProps } from "./character-model";
import atlas from "./cutout-atlas.json";

const CAPACITY = 128;
const HEIGHTS: Record<CharacterModelId, number> = { player: 1.15, rita: 1.08, davide: 1.21, chiara: 1.17, bruno: 1.24, giulia: 1.19, nino: 1.19, leo: 1.21, ada: 1.14, elena: 1.16, headphones: 1.10, businesswoman: 1.19 };

function identity(look?: CharacterLook): CharacterModelId {
  if (look?.model) return look.model;
  if (look?.backpack) return "player";
  if (look?.apron) return "rita";
  if (look?.hairStyle === "bun") return "giulia";
  if (look?.hairStyle === "long") return "chiara";
  if (look?.hat) return /^#(d8|c9)/i.test(look.hair) ? "bruno" : "davide";
  return "davide";
}

/** One atlas submission and one shared shadow submission per Canvas, without a provider. */
class CutoutBatch {
  readonly group = new Group();
  readonly rectangles = new InstancedBufferAttribute(new Float32Array(CAPACITY * 4), 4).setUsage(DynamicDrawUsage);
  readonly people: InstancedMesh;
  readonly shadows: InstancedMesh;
  private free = Array.from({ length: CAPACITY }, (_, index) => CAPACITY - index - 1);
  private active = new Set<number>();
  constructor(readonly scene: Scene, texture: Texture) {
    texture.colorSpace = SRGBColorSpace; texture.needsUpdate = true;
    const plane = new PlaneGeometry(1, 1); plane.translate(0, .5, 0); plane.setAttribute("atlasRect", this.rectangles);
    const material = new ShaderMaterial({
      uniforms: { atlas: { value: texture } },
      vertexShader: `attribute vec4 atlasRect; varying vec2 atlasUv;
        void main() { atlasUv = atlasRect.xy + uv * atlasRect.zw;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D atlas; varying vec2 atlasUv;
        void main() { vec4 ink = texture2D(atlas, atlasUv); if (ink.a < .4) discard;
          gl_FragColor = vec4(ink.rgb, 1.0);
          #include <colorspace_fragment>
        }`,
      toneMapped: false,
    });
    this.people = new InstancedMesh(plane, material, CAPACITY);
    this.people.name = "life-cutout-atlas"; this.people.frustumCulled = false;
    this.people.instanceMatrix.setUsage(DynamicDrawUsage);
    const ground = new PlaneGeometry(1, 1); ground.rotateX(-Math.PI / 2);
    const shadow = new ShaderMaterial({
      uniforms: { ink: { value: new Color("#24303a") } }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 point; void main() { point = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 ink; varying vec2 point; void main() {
        float strength = max(0.0, 1.0 - dot(point, point));
        gl_FragColor = vec4(ink, .20 * strength * strength);
        #include <colorspace_fragment>
      }`, toneMapped: false,
    });
    this.shadows = new InstancedMesh(ground, shadow, CAPACITY);
    this.shadows.name = "life-cutout-blob-shadows"; this.shadows.frustumCulled = false;
    this.shadows.instanceMatrix.setUsage(DynamicDrawUsage);
    this.people.count = this.shadows.count = 0;
    this.group.name = "life-cutout-batch"; this.group.add(this.shadows, this.people); scene.add(this.group);
  }
  add() {
    const index = this.free.pop();
    if (index === undefined) throw new Error("Life cutout batch capacity exceeded");
    this.active.add(index); this.people.count = this.shadows.count = Math.max(...this.active) + 1;
    return index;
  }
  remove(index: number) {
    this.active.delete(index); this.free.push(index);
    const hidden = new Matrix4().makeScale(0, 0, 0);
    this.people.setMatrixAt(index, hidden); this.shadows.setMatrixAt(index, hidden);
    this.people.instanceMatrix.needsUpdate = this.shadows.instanceMatrix.needsUpdate = true;
    this.people.count = this.shadows.count = this.active.size ? Math.max(...this.active) + 1 : 0;
    if (!this.active.size) {
      this.group.removeFromParent();
      for (const mesh of [this.people, this.shadows]) { mesh.geometry.dispose(); (mesh.material as ShaderMaterial).dispose(); mesh.dispose(); }
      batches.delete(this.scene);
    }
  }
}
const batches = new WeakMap<Scene, CutoutBatch>();

export function preloadCutoutCharacters() { useLoader.preload(TextureLoader, "/life/characters/cutout-atlas.webp"); }

/** Drop-in paper figure. The GLBs and original CharacterModel remain the fallback. */
export function CutoutCharacter(props: CharacterModelProps) {
  return <Suspense fallback={null}><LoadedCutout {...props} /></Suspense>;
}

function LoadedCutout({ castId, look, motionRef, phase = 0, scale = 1, wristRef, paused = false, reducedMotion, action, children }: CharacterModelProps) {
  const root = useRef<Group>(null), paper = useRef<Group>(null);
  const preference = useReducedMotion();
  const reduce = reducedMotion ?? Boolean(preference);
  const { scene } = useThree();
  const texture = useLoader(TextureLoader, "/life/characters/cutout-atlas.webp");
  const id = castId ?? identity(look), height = HEIGHTS[id], width = height * atlas.cellWidth / atlas.cellHeight;
  const slot = useRef<{ batch: CutoutBatch; index: number } | null>(null);
  const animation = useRef({ time: phase, steps: phase, measured: false, front: true, flip: false, initialized: false, frame: 0 });
  const vectors = useMemo(() => ({ position: new Vector3(), previous: new Vector3(), size: new Vector3(), forward: new Vector3(), right: new Vector3(), toCamera: new Vector3(), rotation: new Quaternion(), yaw: new Quaternion(), sway: new Quaternion(), shadow: new Matrix4(), up: new Vector3(0, 1, 0), roll: new Vector3(0, 0, 1), matrix: new Matrix4(), drawSize: new Vector3(), hidden: new Matrix4().makeScale(0, 0, 0) }), []);
  useEffect(() => {
    let batch = batches.get(scene);
    if (!batch) { batch = new CutoutBatch(scene, texture); batches.set(scene, batch); }
    const index = batch.add(); slot.current = { batch, index };
    return () => { slot.current = null; batch.remove(index); };
  }, [scene, texture]);

  useFrame(({ camera }, delta) => {
    if (!root.current || !paper.current || !slot.current) return;
    const { batch, index } = slot.current, state = animation.current, v = vectors;
    let visible = true;
    for (let object = root.current as Object3D | null; object; object = object.parent) if (!object.visible) { visible = false; break; }
    if (!visible) {
      batch.people.setMatrixAt(index, v.hidden); batch.shadows.setMatrixAt(index, v.hidden);
      batch.people.instanceMatrix.needsUpdate = batch.shadows.instanceMatrix.needsUpdate = true;
      return;
    }
    root.current.updateWorldMatrix(true, false); root.current.getWorldPosition(v.position); root.current.getWorldScale(v.size); root.current.getWorldQuaternion(v.rotation);
    const travelled = state.measured ? v.position.distanceTo(v.previous) : 0;
    v.previous.copy(v.position); state.measured = true;
    const motion = motionRef?.current;
    const active = action ?? motion?.action;
    const walking = active === "walk" || (!active && Boolean(motion?.walking));
    const talking = active === "talk" || (!active && Boolean(motion?.talking));
    if (!paused || !state.initialized) {
      if (!paused) state.time += Math.min(delta, .05);
      if (!paused && walking && !reduce) state.steps += (active === "walk" ? (motion?.speed ?? 1.4) * Math.min(delta, .05) : travelled) / (.55 * Math.abs(v.size.y));
      v.toCamera.copy(camera.position).sub(v.position).setY(0).normalize();
      v.forward.set(0, 0, 1).applyQuaternion(v.rotation);
      const facing = v.forward.dot(v.toCamera);
      if (Math.abs(facing) > .12) state.front = facing > 0;
      const yaw = Math.atan2(v.toCamera.x, v.toCamera.z);
      v.right.set(Math.cos(yaw), 0, -Math.sin(yaw));
      const lateral = v.forward.dot(v.right);
      if (Math.abs(lateral) > .15) state.flip = lateral < 0;
      v.yaw.setFromAxisAngle(v.up, yaw);
      const wave = reduce ? 0 : walking ? Math.sin(state.steps * Math.PI) : 0;
      const impact = reduce || !walking ? 0 : Math.pow(Math.max(0, Math.cos(state.steps * Math.PI * 2)), 8);
      const breath = reduce ? 0 : Math.sin(state.time * Math.PI * 2 / 3.8) * .006;
      const bounce = reduce ? 0 : walking ? Math.abs(wave) * .014 : talking ? Math.abs(Math.sin(state.time * 8)) * .008 : 0;
      paper.current.position.y = bounce;
      paper.current.quaternion.copy(v.rotation).invert().multiply(v.yaw);
      v.sway.setFromAxisAngle(v.roll, wave * .025);
      paper.current.quaternion.multiply(v.sway);
      paper.current.scale.set(1 + impact * .012, 1 + breath - impact * .025, 1);
      state.frame = (state.front ? 0 : 3) + (walking && !reduce ? 1 + Math.floor(state.steps) % 2 : 0);
      state.initialized = true;
    }
    const frame = state.frame;
    const cell = atlas.characters[id].frames[frame];
    const u = (cell.x + 2) / atlas.width, w = (atlas.cellWidth - 4) / atlas.width;
    batch.rectangles.setXYZW(index, state.flip ? u + w : u, 1 - (cell.y + atlas.cellHeight - 2) / atlas.height, state.flip ? -w : w, (atlas.cellHeight - 4) / atlas.height);
    batch.rectangles.needsUpdate = true;
    paper.current.updateWorldMatrix(true, false);
    const matrix = v.matrix.copy(paper.current.matrixWorld).scale(v.drawSize.set(width, height, 1));
    batch.people.setMatrixAt(index, matrix); batch.people.instanceMatrix.needsUpdate = true;
    v.shadow.makeScale(.48 * v.size.x, 1, .32 * v.size.z).setPosition(v.position.x, v.position.y + .012, v.position.z);
    batch.shadows.setMatrixAt(index, v.shadow); batch.shadows.instanceMatrix.needsUpdate = true;
    // Anatomical right hand follows the selected view, mirroring and paper motion.
    const wrist = paper.current.getObjectByName("wrist_socket");
    if (wrist) wrist.position.set((state.front ? -1 : 1) * (state.flip ? -1 : 1) * width * .27, height * .43, .01);
  });

  return <group ref={root} scale={scale} name={`cutout-${id}`}>
    <group ref={paper}><object3D ref={wristRef} name="wrist_socket" /><object3D name="head" position={[0, height * .87, 0]} /></group>
    {children}
  </group>;
}
