"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { L2Face, type L2FaceColors } from "@/platform/sensory/l2-face/l2-face";
import type { PartnerAccessory, PartnerExpression, PartnerHair, PartnerHairColor, PartnerKind, PartnerLook } from "@/domains/practice-partners/model";
import { partnerHairAsset } from "./partner-hair";
import styles from "./partners.module.css";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const palettes: Record<PartnerLook, L2FaceColors> = {
  sage: { outer: "#286859", inner: "#83b9a0", surface: "#d4e8dd" },
  clay: { outer: "#a4553e", inner: "#de9c7c", surface: "#f3d7c2" },
  blue: { outer: "#365eaa", inner: "#87a9e2", surface: "#d9e5f7" },
  plum: { outer: "#754e84", inner: "#b58cbd", surface: "#ead9ed" },
  rose: { outer: "#b84b79", inner: "#eb92b6", surface: "#f8cfdf" },
  amber: { outer: "#a66a2b", inner: "#e5b76a", surface: "#f9e8c5" },
  cocoa: { outer: "#765149", inner: "#b89082", surface: "#e9cec1" },
  night: { outer: "#3e4c72", inner: "#8296c1", surface: "#dbe3f3" },
};

const DEFAULT_HAIR_FIT = { x: -14, y: -17, scale: 1.28 };
const HAIR_FITS: Partial<Record<PartnerHair, { x: number; y: number; scale: number }>> = {
  "woman-pixie": { x: -21, y: -20, scale: 1.42 },
  "woman-bob": { x: -21, y: -19, scale: 1.42 },
  "woman-long-waves": { x: -22, y: -16, scale: 1.44 },
  "woman-curls": { x: -20, y: -18, scale: 1.4 },
  "woman-long-straight": { x: -21, y: -18, scale: 1.42 },
  "woman-side-ponytail": { x: -10, y: -28, scale: 1.42 },
};

function usePortraitGaze(enabled: boolean) {
  const reduceMotion = useReducedMotion();
  const faceRef = useRef<HTMLDivElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled || reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
    let lastPoint: { x: number; y: number } | null = null;
    let idleTimer: number | undefined;
    const reset = () => setGaze({ x: 0, y: 0 });
    const move = (event: PointerEvent) => {
      if (lastPoint && Math.hypot(event.clientX - lastPoint.x, event.clientY - lastPoint.y) < 24) return;
      lastPoint = { x: event.clientX, y: event.clientY };
      const rect = faceRef.current?.getBoundingClientRect();
      if (!rect) return;
      setGaze({
        x: Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / (window.innerWidth * 0.34))),
        y: Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / (window.innerHeight * 0.34))),
      });
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(reset, 900);
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("blur", reset);
      window.clearTimeout(idleTimer);
    };
  }, [enabled, reduceMotion]);

  return { faceRef, gaze: enabled ? gaze : undefined };
}

const ACCESSORY_ICON_VIEWBOX: Record<PartnerAccessory, string> = {
  none: "15 15 70 70", glasses: "12 25 76 36", moustache: "18 49 64 30",
  cap: "10 -5 80 43", beret: "10 -9 80 43", flower: "58 7 36 36",
  bow: "56 7 38 35", sparkle: "5 14 90 72", earrings: "4 49 92 34", necklace: "17 67 66 34",
  "bucket-hat": "8 -5 84 42", beanie: "13 -7 74 42", beard: "20 48 60 45", sunglasses: "12 25 76 36",
};

const FACIAL_HAIR_COLORS: Record<PartnerHairColor, string> = {
  black: "#34363b", brown: "#805441", gray: "#969ca2", blonde: "#c69552",
};

function AccessoryShapes({ accessory, hairColor = "brown" }: { accessory: PartnerAccessory; hairColor?: PartnerHairColor }) {
  const facialHair = FACIAL_HAIR_COLORS[hairColor];
  return <>
    {accessory === "glasses" && <><circle cx="36" cy="43" r="14" stroke="#34414a" strokeWidth="2.8" /><circle cx="64" cy="43" r="14" stroke="#34414a" strokeWidth="2.8" /><path d="M50 40q1-3 2 0M22 39l-6-2m62 2 6-2" stroke="#34414a" strokeWidth="2.8" strokeLinecap="round" /></>}
    {accessory === "sunglasses" && <><rect x="22" y="29" width="28" height="28" rx="7" fill="#6d5b78" fillOpacity="0.72" stroke="#594563" strokeWidth="3" /><rect x="50" y="29" width="28" height="28" rx="7" fill="#6d5b78" fillOpacity="0.72" stroke="#594563" strokeWidth="3" /><path d="M50 35q1-3 2 0M22 35l-7-2m63 2 7-2" stroke="#594563" strokeWidth="3" strokeLinecap="round" /></>}
    {accessory === "moustache" && <path d="M50 65c-5-5-10-2-13 1-5 5-11 4-14-1 9 3 12-10 22-7 3 1 4 3 5 4 1-1 2-3 5-4 10-3 13 10 22 7-3 5-9 6-14 1-3-3-8-6-13-1Z" fill={facialHair} />}
    {accessory === "beard" && <><path d="M26 56c3 8 4 19 12 25 7 6 17 9 24 0 8-6 9-17 12-25-6 5-11 8-17 8-3 5-11 5-14 0-6 0-11-3-17-8Z" fill={facialHair} /><path d="M38 75q12 10 24 0" stroke="#fff" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" /></>}
    {accessory === "cap" && <><path d="M21 24C23 9 36 1 51 1c17 0 29 9 30 24-20-5-40-5-60-1Z" fill="#d99a68" /><path d="M29 16c7-6 16-9 27-8" stroke="#f5cba5" strokeWidth="2.5" strokeLinecap="round" /><path d="M17 27c21-8 46-8 68 0l4 4c-22-5-48-5-72 1-3 0-4-3 0-5Z" fill="#a9664d" /></>}
    {accessory === "beret" && <><path d="M17 21C19 7 37-1 58 1c19 2 27 10 25 22-20-5-43-5-66-2Z" fill="#a991be" /><path d="M28 13C39 6 54 6 67 9" stroke="#d5c2df" strokeWidth="2.5" strokeLinecap="round" /><path d="M16 24c21-7 48-7 69-1" stroke="#725883" strokeWidth="5" strokeLinecap="round" /><path d="M54 1v-7" stroke="#725883" strokeWidth="4" strokeLinecap="round" /></>}
    {accessory === "bucket-hat" && <><path d="M26 5q24-11 48 0l5 18q-29-7-58 0Z" fill="#83b9ae" /><path d="M31 11q19-7 38 0" stroke="#c6e3d9" strokeWidth="2.5" strokeLinecap="round" /><path d="M21 21q29-8 58 0l10 9q-39-8-78 0Z" fill="#4f8c80" /><path d="M17 27q33-7 66 0" stroke="#c6e3d9" strokeWidth="1.5" strokeLinecap="round" /></>}
    {accessory === "beanie" && <><path d="M23 24C24 7 35-3 50-3S76 7 77 24Z" fill="#e4ad69" /><path d="M31 15q19-12 38 0" stroke="#f7d29f" strokeWidth="2.5" strokeLinecap="round" /><rect x="20" y="20" width="60" height="12" rx="5" fill="#bd7b55" /><path d="M29 24v5m10-5v5m11-5v5m11-5v5m10-5v5" stroke="#e4ad69" strokeWidth="1.7" strokeLinecap="round" /></>}
    {accessory === "flower" && <g transform="translate(76 25)" fill="#fff4f7" stroke="#b84b79" strokeWidth="1.4"><circle cy="-7" r="5.5" /><circle cx="7" r="5.5" /><circle cy="7" r="5.5" /><circle cx="-7" r="5.5" /><circle r="4" fill="#e6ac59" /></g>}
    {accessory === "bow" && <><path d="M75 23c-8-9-16-8-15 0 0 8 9 9 15 2 6 7 15 6 15-2 0-8-8-9-15 0Z" fill="#fff4f7" stroke="#9e3e69" strokeWidth="2" /><circle cx="75" cy="24" r="4" fill="#9e3e69" /></>}
    {accessory === "sparkle" && <><path d="m19 22 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6Zm64 47 1.5 4.5L89 75l-4.5 1.5L83 81l-1.5-4.5L77 75l4.5-1.5L83 69Z" fill="#fff" stroke="#b07638" strokeWidth="1.5" strokeLinejoin="round" /></>}
    {accessory === "earrings" && <><circle cx="12" cy="55" r="3.5" fill="#f1d58e" /><circle cx="88" cy="55" r="3.5" fill="#f1d58e" /><path d="M12 59c-5 3-5 11 0 15 5-4 5-12 0-15Zm76 0c-5 3-5 11 0 15 5-4 5-12 0-15Z" stroke="#dba854" strokeWidth="3" strokeLinejoin="round" /></>}
    {accessory === "necklace" && <><path d="M25 75C33 85 42 90 50 90s17-5 25-15" stroke="#dba854" strokeWidth="3" strokeLinecap="round" /><circle cx="25" cy="75" r="2.5" fill="#f1d58e" /><circle cx="75" cy="75" r="2.5" fill="#f1d58e" /><path d="M50 85l5 6-5 7-5-7 5-6Z" fill="#f1d58e" stroke="#dba854" strokeWidth="1.5" /></>}
  </>;
}

export function PartnerAccessoryIcon({ accessory }: { accessory: PartnerAccessory }) {
  return <svg className={styles.accessoryOptionArt} viewBox={ACCESSORY_ICON_VIEWBOX[accessory]} fill="none" aria-hidden="true" focusable="false">
    {accessory === "none" ? <><circle cx="50" cy="50" r="27" stroke="currentColor" strokeWidth="4" /><path d="M32 68 68 32" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /></> : <AccessoryShapes accessory={accessory} />}
  </svg>;
}

export function PartnerPortrait({ look, ringLook, innerLook, accessory, hair = "none", hairColor = "brown", expression = "happy", kind, size = "medium", followCursor = false, reactTo, animateCustomization = false }: {
  look: PartnerLook;
  ringLook?: PartnerLook | null;
  innerLook?: PartnerLook | null;
  accessory: PartnerAccessory;
  hair?: PartnerHair;
  hairColor?: PartnerHairColor;
  expression?: PartnerExpression;
  kind?: PartnerKind;
  size?: "small" | "medium" | "large";
  followCursor?: boolean;
  reactTo?: number;
  animateCustomization?: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const instanceId = useId().replaceAll(":", "");
  const { faceRef, gaze } = usePortraitGaze(followCursor);
  const outer = palettes[look] ?? palettes.sage;
  const ring = palettes[ringLook ?? look] ?? outer;
  const center = palettes[innerLook ?? look] ?? outer;
  const initialTransform = animateCustomization && !reducedMotion ? "translateX(10px)" : "translateX(0px)";
  const exitTransform = animateCustomization && !reducedMotion ? "translateX(-10px)" : "translateX(0px)";
  const layerTransition = { duration: animateCustomization ? reducedMotion ? 0.12 : 0.22 : 0, ease: MOTION_EASE_OUT };
  const hairAsset = hair === "none" ? null : partnerHairAsset(hair, hairColor);
  const hairFit = HAIR_FITS[hair] ?? DEFAULT_HAIR_FIT;
  const hairKey = `${hair}:${hairColor}`;
  const hairMaskId = `partner-hair-${instanceId}-${hair}-${hairColor}`;

  return (
    <div ref={faceRef} className={`${styles.portrait} ${styles[`portrait_${size}`]}`} data-look={look} data-hair={hair} aria-hidden="true">
      <L2Face expression={expression} eyeMotion={kind === "romantic" ? "flirty" : kind === "colleague" ? "attentive" : kind === "buddy" ? "friendly" : undefined} colors={{ outer: outer.outer, inner: ring.inner, surface: center.surface }} gaze={gaze} reactTo={reactTo} size="card" className={styles.partnerFace}
        underEyes={<AnimatePresence initial={false}>{hairAsset && <motion.div key={hairKey} className={styles.hairInside}
          initial={{ opacity: 0, transform: initialTransform }} animate={{ opacity: 1, transform: "translateX(0px)" }} exit={{ opacity: 0, transform: exitTransform }} transition={layerTransition}>
          <Image className={styles.hairImage} style={{ transform: `translate(${hairFit.x}%, ${hairFit.y}%) scale(${hairFit.scale})` }} src={hairAsset} alt="" width={512} height={512} unoptimized draggable={false} />
        </motion.div>}</AnimatePresence>} />
      <AnimatePresence initial={false}>
        {hairAsset && <motion.svg key={hairKey} data-hair={hair} data-hair-color={hairColor} className={styles.hair} viewBox="-50 -50 200 200" aria-hidden="true" focusable="false"
          initial={{ opacity: 0, transform: initialTransform }} animate={{ opacity: 1, transform: "translateX(0px)" }} exit={{ opacity: 0, transform: exitTransform }} transition={layerTransition}>
          <defs><mask id={hairMaskId} maskUnits="userSpaceOnUse" x="-80" y="-80" width="260" height="260"><rect x="-80" y="-80" width="260" height="260" fill="white" /><circle cx="50" cy="50" r="37" fill="black" /></mask></defs>
          {/* Keep the cutout fixed and slightly inside the face edge so the two hair layers overlap without a seam. */}
          <g mask={`url(#${hairMaskId})`}>
            <image href={hairAsset} width="100" height="100" transform={`translate(${hairFit.x} ${hairFit.y}) scale(${hairFit.scale})`} />
          </g>
        </motion.svg>}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {accessory !== "none" && <motion.svg key={accessory} data-accessory={accessory} className={styles.accessory} viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false"
          initial={{ opacity: 0, transform: initialTransform }}
          animate={{ opacity: 1, transform: "translateX(0px)" }}
          exit={{ opacity: 0, transform: exitTransform }}
          transition={layerTransition}>
          <AccessoryShapes accessory={accessory} hairColor={hairColor} />
        </motion.svg>}
      </AnimatePresence>
    </div>
  );
}
