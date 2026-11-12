"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export type ReviewScoreTone = "danger" | "amber" | "primary" | "success";

export function normalizeReviewScore(score: number) {
  return Math.max(0, Math.min(10, Math.round(score * 10) / 10));
}

export function getReviewScoreBand(score: number): {
  title: string;
  description: string;
  tone: ReviewScoreTone;
} {
  if (score >= 9.5) return { title: "You owned that", description: "Clear, natural, and in control the whole way.", tone: "success" };
  if (score >= 8) return { title: "Ready for the real thing", description: "You’d handle this outside the app.", tone: "success" };
  // Score bands describe the language only. Whether the scenario goal was met
  // comes from the review's own evidence, never from the number.
  if (score >= 6.5) return { title: "You got through it", description: "You kept it moving, but the language was limited.", tone: "primary" };
  if (score >= 5) return { title: "Rough but alive", description: "You kept it going — one or two moves need work.", tone: "amber" };
  return { title: "It fell apart", description: "Good. Now retry the hard part.", tone: "danger" };
}

function scoreToneClasses(tone: ReviewScoreTone) {
  switch (tone) {
    case "success": return { colors: ["#0891b2", "#0d9488", "#059669"], pointer: "#047857" };
    case "primary": return { colors: ["#0284c7", "#2563eb", "#1d4ed8"], pointer: "#1d4ed8" };
    case "amber": return { colors: ["#ca8a04", "#d97706", "#ea580c"], pointer: "#c2410c" };
    case "danger": return { colors: ["#e11d48", "#dc2626", "#b91c1c"], pointer: "#b91c1c" };
  }
}

export function ReviewScoreGauge({
  score,
  tone,
  size = "sm",
}: {
  score: number;
  tone: ReviewScoreTone;
  size?: "sm" | "lg" | "xl";
}) {
  const normalized = normalizeReviewScore(score);
  const colors = scoreToneClasses(tone);
  const gradientId = useId().replace(/:/g, "");
  const widthClass = size === "xl" ? "w-40" : size === "lg" ? "w-36" : "w-28";
  const geometry = getGaugeGeometry(size);
  const valueAngle = 180 - (normalized / 10) * 180;
  const needleEnd = polarPoint(geometry.centerX, geometry.centerY, geometry.needleLength, valueAngle);
  const showDenominator = size !== "sm";

  return (
    <div
      className={cn(
        "grid aspect-square shrink-0 place-items-center overflow-hidden rounded-full border border-border/90 bg-muted/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),inset_0_-12px_30px_rgba(15,23,42,0.035)] dark:bg-muted/35 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),inset_0_-12px_30px_rgba(0,0,0,0.16)]",
        widthClass,
      )}
      aria-label={`Score ${normalized} out of 10`}
    >
      <svg viewBox={geometry.viewBox} role="img" aria-hidden="true" className="block h-auto w-[88%]">
        <defs>
          <linearGradient id={gradientId} x1={geometry.centerX - geometry.radius} x2={geometry.centerX + geometry.radius} y1={geometry.centerY} y2={geometry.centerY} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={colors.colors[0]} />
            <stop offset="58%" stopColor={colors.colors[1]} />
            <stop offset="100%" stopColor={colors.colors[2]} />
          </linearGradient>
          <linearGradient id={`${gradientId}-needle`} x1={geometry.centerX} x2={needleEnd.x} y1={geometry.centerY} y2={needleEnd.y} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--foreground)" />
            <stop offset="100%" stopColor={colors.pointer} />
          </linearGradient>
        </defs>
        <path d={arcPath(geometry.centerX, geometry.centerY, geometry.radius, 180, 0)} fill="none" stroke="var(--border)" strokeLinecap="round" strokeWidth={geometry.strokeWidth} />
        {normalized > 0 && (
          <path d={arcPath(geometry.centerX, geometry.centerY, geometry.radius, 180, valueAngle)} fill="none" stroke={`url(#${gradientId})`} strokeLinecap="round" strokeWidth={geometry.strokeWidth} />
        )}
        <line x1={geometry.centerX} x2={needleEnd.x} y1={geometry.centerY} y2={needleEnd.y} stroke="var(--foreground)" strokeLinecap="round" strokeOpacity="0.18" strokeWidth={geometry.needleWidth + 3} />
        <line x1={geometry.centerX} x2={needleEnd.x} y1={geometry.centerY} y2={needleEnd.y} stroke={`url(#${gradientId}-needle)`} strokeLinecap="round" strokeWidth={geometry.needleWidth} />
        <circle cx={geometry.centerX} cy={geometry.centerY} r={geometry.hubRadius} fill="var(--foreground)" />
        <circle cx={geometry.centerX} cy={geometry.centerY} r={geometry.hubDot} fill="var(--card)" />
        <text x={geometry.centerX} y={geometry.valueY} textAnchor="middle" dominantBaseline="central" className="fill-foreground font-black" style={{ fontSize: geometry.valueFontSize, letterSpacing: "-0.02em" }}>
          {normalized}
        </text>
        {showDenominator && (
          <text x={geometry.centerX} y={geometry.denominatorY} textAnchor="middle" dominantBaseline="central" className="fill-muted-foreground font-bold" style={{ fontSize: geometry.denominatorFontSize, letterSpacing: 0 }}>
            /10
          </text>
        )}
        {size === "xl" && (
          <>
            <text x={geometry.centerX - geometry.radius} y={geometry.centerY + geometry.strokeWidth / 2 + 10} textAnchor="middle" dominantBaseline="hanging" className="fill-muted-foreground/60 font-bold uppercase tracking-wider animate-in fade-in duration-[var(--duration-ui)]" style={{ fontSize: 9 }}>LOW</text>
            <text x={geometry.centerX + geometry.radius} y={geometry.centerY + geometry.strokeWidth / 2 + 10} textAnchor="middle" dominantBaseline="hanging" className="fill-muted-foreground/60 font-bold uppercase tracking-wider animate-in fade-in duration-[var(--duration-ui)]" style={{ fontSize: 9 }}>HIGH</text>
          </>
        )}
      </svg>
    </div>
  );
}

function getGaugeGeometry(size: "sm" | "lg" | "xl") {
  const pad = 4;
  if (size === "xl") {
    const centerX = 100, centerY = 80, radius = 64, strokeWidth = 16;
    const top = centerY - radius - strokeWidth / 2 - pad;
    const valueFontSize = 42, denominatorFontSize = 16, gap = 10;
    const valueY = centerY + 34;
    const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
    const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
    return { centerX, centerY, radius, strokeWidth, needleLength: 48, needleWidth: 5, hubRadius: 8, hubDot: 4, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
  }
  if (size === "lg") {
    const centerX = 100, centerY = 78, radius = 60, strokeWidth = 14;
    const top = centerY - radius - strokeWidth / 2 - pad;
    const valueFontSize = 38, denominatorFontSize = 15, gap = 8;
    const valueY = centerY + 32;
    const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
    const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
    return { centerX, centerY, radius, strokeWidth, needleLength: 44, needleWidth: 5, hubRadius: 7, hubDot: 3.5, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
  }
  const centerX = 100, centerY = 76, radius = 56, strokeWidth = 12;
  const top = centerY - radius - strokeWidth / 2 - pad;
  const valueFontSize = 28, denominatorFontSize = 11, gap = 7;
  const valueY = centerY + 28;
  const denominatorY = valueY + valueFontSize * 0.5 + gap + denominatorFontSize * 0.5;
  const bottom = denominatorY + denominatorFontSize * 0.5 + pad;
  return { centerX, centerY, radius, strokeWidth, needleLength: 40, needleWidth: 4, hubRadius: 6, hubDot: 3, valueY, valueFontSize, denominatorY, denominatorFontSize, viewBox: `${centerX - radius - strokeWidth / 2 - pad} ${top} ${(radius + strokeWidth / 2 + pad) * 2} ${bottom - top}` };
}

function polarPoint(centerX: number, centerY: number, radius: number, angleDeg: number) {
  const angleRad = (Math.PI / 180) * angleDeg;
  return { x: centerX + radius * Math.cos(angleRad), y: centerY - radius * Math.sin(angleRad) };
}

function arcPath(centerX: number, centerY: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarPoint(centerX, centerY, radius, startAngle);
  const end = polarPoint(centerX, centerY, radius, endAngle);
  const largeArcFlag = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
}
