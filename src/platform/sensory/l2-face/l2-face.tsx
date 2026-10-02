"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./l2-face.module.css";
import { L2_EXPRESSIONS, type L2Expression } from "@/platform/sensory/model";
export { L2_EXPRESSIONS, type L2Expression } from "@/platform/sensory/model";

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

type EyeState = {
  lower: { rotation: number; position: number };
  upper: { rotation: number; position: number };
};

type ExpressionState = {
  face: { rotationX: number; rotationY: number; rotationZ: number };
  left: EyeState;
  right: EyeState;
  colors: { outer: string; inner: string; surface: string };
};

const states: Record<L2Expression, ExpressionState> = {
  neutral: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#61727a", inner: "#9aabb0", surface: "#d4dcdd" },
  },
  happy: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 20, position: 40 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: -20, position: 40 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#338a4a", inner: "#80c58b", surface: "#badbbf" },
  },
  sad: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: -20, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 20, position: 40 } },
    colors: { outer: "#267fa8", inner: "#6bbbd3", surface: "#b7dce5" },
  },
  angry: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 20, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: -20, position: 40 } },
    colors: { outer: "#bd4141", inner: "#e46c64", surface: "#eaa59e" },
  },
  confused: {
    face: { rotationX: 0, rotationY: -15, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 40 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#82529b", inner: "#b482c4", surface: "#d8c5dd" },
  },
  suspicious: {
    face: { rotationX: 0, rotationY: 15, rotationZ: 0 },
    left: { lower: { rotation: -4, position: 20 }, upper: { rotation: 4, position: 20 } },
    right: { lower: { rotation: 4, position: 20 }, upper: { rotation: -4, position: 20 } },
    colors: { outer: "#c59a27", inner: "#e6ca68", surface: "#eadc9d" },
  },
  wideEyed: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 5 }, upper: { rotation: 0, position: 5 } },
    right: { lower: { rotation: 0, position: 5 }, upper: { rotation: 0, position: 5 } },
    colors: { outer: "#d86d42", inner: "#eaa15b", surface: "#efd0a8" },
  },
  pokerFace: {
    face: { rotationX: 10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 45 }, upper: { rotation: 0, position: 45 } },
    right: { lower: { rotation: 0, position: 45 }, upper: { rotation: 0, position: 45 } },
    colors: { outer: "#6952a0", inner: "#9782c0", surface: "#c4b7dc" },
  },
  oneEyeClosed: {
    face: { rotationX: 0, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 50 }, upper: { rotation: 0, position: 50 } },
    colors: { outer: "#c5537b", inner: "#e58aa7", surface: "#efbbcb" },
  },
  sideEye: {
    face: { rotationX: 10, rotationY: -20, rotationZ: 0 },
    left: { lower: { rotation: -15, position: 35 }, upper: { rotation: -15, position: 35 } },
    right: { lower: { rotation: -15, position: 35 }, upper: { rotation: -15, position: 35 } },
    colors: { outer: "#34887f", inner: "#79b9b1", surface: "#b7d9d5" },
  },
  playful: {
    face: { rotationX: -5, rotationY: 0, rotationZ: 8 },
    left: { lower: { rotation: 25, position: 10 }, upper: { rotation: -15, position: 10 } },
    right: { lower: { rotation: -25, position: 10 }, upper: { rotation: 15, position: 10 } },
    colors: { outer: "#c99125", inner: "#e9c761", surface: "#eddaa0" },
  },
  surprised: {
    face: { rotationX: -10, rotationY: 0, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    right: { lower: { rotation: 0, position: 0 }, upper: { rotation: 0, position: 0 } },
    colors: { outer: "#ca6239", inner: "#e9a464", surface: "#efd0b5" },
  },
  sleepy: {
    face: { rotationX: 12, rotationY: -6, rotationZ: 0 },
    left: { lower: { rotation: 0, position: 22 }, upper: { rotation: 0, position: 38 } },
    right: { lower: { rotation: 0, position: 22 }, upper: { rotation: 0, position: 38 } },
    colors: { outer: "#61529a", inner: "#9484c0", surface: "#c9bee0" },
  },
  winking: {
    face: { rotationX: 0, rotationY: 6, rotationZ: -6 },
    left: { lower: { rotation: 10, position: 12 }, upper: { rotation: -10, position: 8 } },
    right: { lower: { rotation: 0, position: 50 }, upper: { rotation: 0, position: 50 } },
    colors: { outer: "#bb4775", inner: "#dd7e9e", surface: "#efb9ca" },
  },
  thinking: {
    face: { rotationX: 8, rotationY: -18, rotationZ: 0 },
    left: { lower: { rotation: 8, position: 16 }, upper: { rotation: -20, position: 28 } },
    right: { lower: { rotation: 4, position: 8 }, upper: { rotation: -8, position: 12 } },
    colors: { outer: "#367f87", inner: "#74bbc4", surface: "#b9dfe3" },
  },
  excited: {
    face: { rotationX: -6, rotationY: 0, rotationZ: 10 },
    left: { lower: { rotation: 20, position: 20 }, upper: { rotation: -10, position: 4 } },
    right: { lower: { rotation: -20, position: 20 }, upper: { rotation: 10, position: 4 } },
    colors: { outer: "#73983c", inner: "#a9c878", surface: "#d6e3ac" },
  },
};

type FaceStyle = CSSProperties & Record<`--${string}`, string>;
type BlinkPattern = "single" | "double";

function randomBlinkDelay(firstBlink: boolean) {
  const minimum = firstBlink ? 1600 : 2800;
  const range = firstBlink ? 1700 : 3800;
  return minimum + Math.round(Math.random() * range);
}

export type L2FaceColors = { outer: string; inner: string; surface: string };

function expressionStyle(expression: L2Expression, colors?: L2FaceColors, gaze?: { x: number; y: number }): FaceStyle {
  const state = states[expression];
  const palette = colors ?? state.colors;
  return {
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
