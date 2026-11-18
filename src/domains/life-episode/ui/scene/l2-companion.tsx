"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { AdditiveBlending, CanvasTexture, SRGBColorSpace, TextureLoader, type Group, type Sprite, type Vector3 } from "three";

/** A soft radial glow drawn once; shared by every companion instance. */
function glowTexture(color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d")!, gradient = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, color); gradient.addColorStop(0.45, `${color}88`); gradient.addColorStop(1, `${color}00`);
  g.fillStyle = gradient; g.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * L2 lives in the world as a small glowing face at the learner's shoulder. It reads its position
 * from the shared "companion" anchor every frame (no DOM, no throttling), so it never lags the camera.
 * Thinking: a gentle pulse. Happy: a little hop. Tap it to ask for help.
 */
export function L2Companion({ anchorsRef, expression, reducedMotion, onTap }: {
  anchorsRef: RefObject<Map<string, Vector3>>; expression: "neutral" | "thinking" | "happy"; reducedMotion: boolean; onTap: () => void;
}) {
  const face = useMemo(() => {
    const texture = new TextureLoader().load("/brand/l2-face-smile-transparent-192.png");
    texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4;
    return texture;
  }, []);
  const glow = useMemo(() => glowTexture("#7fe3a0"), []);
  const group = useRef<Group>(null), faceRef = useRef<Sprite>(null), glowRef = useRef<Sprite>(null);
  const hop = useRef(0), last = useRef(expression);
  useFrame(({ clock, camera }, delta) => {
    const anchor = anchorsRef.current.get("companion");
    const g = group.current;
    if (!g) return;
    g.visible = Boolean(anchor);
    if (!anchor) return;
    if (last.current !== expression) { if (expression === "happy") hop.current = 1; last.current = expression; }
    hop.current = Math.max(0, hop.current - delta * 1.6);
    const t = reducedMotion ? 0 : clock.elapsedTime;
    const lift = reducedMotion ? 0 : Math.sin(hop.current * Math.PI) * 0.22;
    g.position.set(anchor.x, anchor.y + lift, anchor.z);
    const thinking = expression === "thinking";
    const pulse = thinking && !reducedMotion ? 1 + Math.sin(t * 6) * 0.06 : 1;
    // A touch of squash on the bob makes it feel alive rather than mechanical.
    const squash = reducedMotion ? 0 : Math.sin(t * 2.2) * 0.025;
    // Close to the lens (conversations) L2 would loom; keep its on-screen size about constant up close.
    const near = Math.min(1, camera.position.distanceTo(g.position) / 9);
    const size = 0.3 * Math.max(0.55, near);
    faceRef.current!.scale.set(size * pulse * (1 + squash), size * pulse * (1 - squash), 1);
    glowRef.current!.scale.setScalar(size / 0.3 * (thinking ? 0.62 : 0.5) * (1 + (reducedMotion ? 0 : Math.sin(t * 3) * 0.05)));
    (glowRef.current!.material as { opacity: number }).opacity = thinking ? 0.7 : 0.4;
  });
  const tap = (event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); onTap(); };
  return <group ref={group} name="l2-companion">
    <sprite ref={glowRef} renderOrder={9}>
      <spriteMaterial map={glow} transparent depthWrite={false} blending={AdditiveBlending} opacity={0.55} toneMapped={false} />
    </sprite>
    <sprite ref={faceRef} renderOrder={10} onClick={tap} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <spriteMaterial map={face} transparent depthWrite={false} toneMapped={false} />
    </sprite>
  </group>;
}
