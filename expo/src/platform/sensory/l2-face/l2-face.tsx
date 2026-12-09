"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./l2-face.module.css";
import { L2_FACE_STATES } from "./expressions";
import { L2_FACE_GEOMETRY as face } from "./geometry";
import { L2_EXPRESSIONS, type L2Expression } from "@shared/sensory/model";
export { L2_EXPRESSIONS, type L2Expression } from "@shared/sensory/model";

export const L2_EXPRESSION_LABELS: Record<L2Expression, string> = {
  neutral: "Neutral",
  happy: "Happy",
  sad: "Sad",
  angry: "Angry",
  confused: "Confused",
  suspicious: "Suspicious",
  wideEyed: "Wide-eyed",
  pokerFace: "Poker face",
  oneEyeClosed: "One eye closed",
  sideEye: "Side-eye",
  playful: "Playful",
  surprised: "Surprised",
  sleepy: "Sleepy",
  winking: "Winking",
  thinking: "Thinking",
  excited: "Excited",
};


type FaceStyle = CSSProperties & Record<`--${string}`, string>;

const percent = (value: number) => `${(value * 100).toFixed(3)}%`;
// The rings nest, so each is sized against its parent; the eyes are placed on the surface.
const band = face.eyeSpacing + face.eye;
const GEOMETRY: FaceStyle = {
  "--inner-size": percent(face.inner / face.diameter),
  "--surface-size": percent(face.surface / face.inner),
  "--eye-band": percent(band / face.surface),
  "--eye-band-left": percent((1 - band / face.surface) / 2),
  "--eye-band-top": percent((face.surface / 2 - face.eyeRise - face.eye / 2) / face.surface),
  "--eye-size": percent(face.eye / band),
  "--eye-gap": percent((face.eyeSpacing - face.eye) / band),
};
type BlinkPattern = "single" | "double";

function randomBlinkDelay(firstBlink: boolean) {
  const minimum = firstBlink ? 1600 : 2800;
  const range = firstBlink ? 1700 : 3800;
  return minimum + Math.round(Math.random() * range);
}

export type L2FaceColors = { outer: string; inner: string; surface: string };

function expressionStyle(expression: L2Expression, colors?: L2FaceColors, gaze?: { x: number; y: number }): FaceStyle {
  const state = L2_FACE_STATES[expression];
  const palette = colors ?? state.colors;
  return {
    ...GEOMETRY,
    "--face-outer": palette.outer,
    "--face-inner": palette.inner,
    "--face-surface": palette.surface,
    "--left-lower-rotation": `${state.left.lower.rotation}deg`,
    "--left-lower-position": `${state.left.lower.position}%`,
    "--left-upper-rotation": `${state.left.upper.rotation}deg`,
    "--left-upper-position": `${state.left.upper.position}%`,
    "--right-lower-rotation": `${state.right.lower.rotation}deg`,
    "--right-lower-position": `${state.right.lower.position}%`,
    "--right-upper-rotation": `${state.right.upper.rotation}deg`,
    "--right-upper-position": `${state.right.upper.position}%`,
    "--face-rotation-x": `${state.face.rotationX}deg`,
    "--face-rotation-y": `${state.face.rotationY}deg`,
    "--face-rotation-z": `${state.face.rotationZ}deg`,
    "--gaze-x": `${(gaze?.x ?? 0) * 8}%`,
    "--gaze-y": `${(gaze?.y ?? 0) * 8}%`,
  };
}

export function L2Face({
  expression: controlledExpression,
  autoPlay = false,
  intervalMs = 3200,
  size = "card",
  className,
  colors,
  gaze,
  eyeMotion,
  reactTo,
  underEyes,
  onExpressionChange,
}: {
  expression?: L2Expression;
  autoPlay?: boolean;
  intervalMs?: number;
  size?: "dock" | "guide" | "header" | "presence" | "companion" | "card";
  className?: string;
  colors?: L2FaceColors;
  gaze?: { x: number; y: number };
  eyeMotion?: "friendly" | "flirty" | "attentive";
  reactTo?: number;
  underEyes?: ReactNode;
  onExpressionChange?: (expression: L2Expression, index: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [blinkPattern, setBlinkPattern] = useState<BlinkPattern | null>(null);
  const [eyeTiming, setEyeTiming] = useState<{ duration: string; delay: string } | null>(null);
  const expression = controlledExpression ?? L2_EXPRESSIONS[index];

  useEffect(() => {
    if (!eyeMotion) return;
    const base = eyeMotion === "flirty" ? 6.2 : eyeMotion === "attentive" ? 5.4 : 4.6;
    setEyeTiming({
      duration: `${(base * (0.85 + Math.random() * 0.3)).toFixed(2)}s`,
      delay: `${(-Math.random() * base).toFixed(2)}s`,
    });
  }, [eyeMotion]);

  useEffect(() => {
    if (!reactTo || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pattern = eyeMotion === "flirty" ? "double" : "single";
    setBlinkPattern(pattern);
    const timer = window.setTimeout(() => setBlinkPattern(null), pattern === "double" ? 760 : 420);
    return () => window.clearTimeout(timer);
  }, [reactTo, eyeMotion]);

  useEffect(() => {
    if (!autoPlay || controlledExpression) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % L2_EXPRESSIONS.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoPlay, controlledExpression, intervalMs]);

  useEffect(() => {
    const currentIndex = L2_EXPRESSIONS.indexOf(expression);
    onExpressionChange?.(expression, currentIndex);
  }, [expression, onExpressionChange]);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let blinkTimer: number | undefined;
    let resetTimer: number | undefined;
    let cancelled = false;

    function scheduleBlink(firstBlink = false) {
      window.clearTimeout(blinkTimer);
      blinkTimer = window.setTimeout(() => {
        if (cancelled || motionPreference.matches) return;
        const pattern: BlinkPattern = Math.random() < 0.2 ? "double" : "single";
        setBlinkPattern(pattern);
        resetTimer = window.setTimeout(
          () => {
            setBlinkPattern(null);
            scheduleBlink();
          },
          pattern === "double" ? 760 : 420,
        );
      }, randomBlinkDelay(firstBlink));
    }

    function handleMotionPreference() {
      window.clearTimeout(blinkTimer);
      window.clearTimeout(resetTimer);
      setBlinkPattern(null);
      if (!motionPreference.matches) scheduleBlink(true);
    }

    handleMotionPreference();
    motionPreference.addEventListener("change", handleMotionPreference);
    return () => {
      cancelled = true;
      window.clearTimeout(blinkTimer);
      window.clearTimeout(resetTimer);
      motionPreference.removeEventListener("change", handleMotionPreference);
    };
  }, []);

  const style = expressionStyle(expression, colors, gaze);
  if (eyeTiming) {
    style["--partner-eye-duration"] = eyeTiming.duration;
    style["--partner-eye-delay"] = eyeTiming.delay;
  }

  return (
    <div
      className={cn(styles.face, styles[size], className)}
      data-expression={expression}
      data-eye-motion={eyeMotion}
      data-gaze={gaze ? "" : undefined}
      data-blink={blinkPattern ?? undefined}
      style={style}
      role="img"
      aria-label={`L2 looks ${L2_EXPRESSION_LABELS[expression].toLowerCase()}`}
    >
      <div className={styles.outerRing}>
        <div className={styles.innerRing}>
          <div className={styles.surface}>
            {underEyes}
            <div className={styles.eyeStage}>
              <Eye side="left" />
              <Eye side="right" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Eye({ side }: { side: "left" | "right" }) {
  return (
    <div className={cn(styles.eye, styles[side])}>
      <div className={cn(styles.lidLayer, styles.lower)}><div className={styles.lid} /></div>
      <div className={cn(styles.lidLayer, styles.upper)}><div className={styles.lid} /></div>
    </div>
  );
}
