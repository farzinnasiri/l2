"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

import {
  normalizeReviewScore,
  reviewGaugeArc,
  reviewGaugeGeometry,
  reviewGaugePoint,
  reviewScoreToneColors,
  type ReviewScoreTone,
} from "../review-score";

export { getReviewScoreBand, normalizeReviewScore } from "../review-score";
export type { ReviewScoreTone } from "../review-score";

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
  const colors = reviewScoreToneColors(tone);
  const gradientId = useId().replace(/:/g, "");
  const widthClass = size === "xl" ? "w-40" : size === "lg" ? "w-36" : "w-28";
  const geometry = reviewGaugeGeometry(size);
  const valueAngle = 180 - (normalized / 10) * 180;
  const needleEnd = reviewGaugePoint(geometry.centerX, geometry.centerY, geometry.needleLength, valueAngle);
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
        <path d={reviewGaugeArc(geometry.centerX, geometry.centerY, geometry.radius, 180, 0)} fill="none" stroke="var(--border)" strokeLinecap="round" strokeWidth={geometry.strokeWidth} />
        {normalized > 0 && (
          <path d={reviewGaugeArc(geometry.centerX, geometry.centerY, geometry.radius, 180, valueAngle)} fill="none" stroke={`url(#${gradientId})`} strokeLinecap="round" strokeWidth={geometry.strokeWidth} />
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
