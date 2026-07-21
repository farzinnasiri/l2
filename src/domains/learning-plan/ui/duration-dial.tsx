"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatExposureDuration } from "../exposure";
import styles from "./duration-dial.module.css";

export const MIN_DURATION_MINUTES = 5;
export const MAX_DURATION_MINUTES = 240;

const STEP_MINUTES = 5;
const CENTER_X = 160;
const CENTER_Y = 145;
const ARC_RADIUS = 103;
const START_ANGLE = 135;
const SWEEP_ANGLE = 270;
// Common listening sessions get most of the dial. Longer sessions remain
// available without making a useful 10–30 minutes look negligible.
const SCALE_ANCHORS = [
  { minutes: 5, ratio: 0 },
  { minutes: 15, ratio: 0.25 },
  { minutes: 60, ratio: 0.7 },
  { minutes: 120, ratio: 0.9 },
  { minutes: 240, ratio: 1 },
] as const;
const MARKERS = [
  { minutes: 5, label: "5m" },
  { minutes: 15, label: "15m" },
  { minutes: 30, label: "30m" },
  { minutes: 60, label: "1h" },
  { minutes: 120, label: "2h" },
  { minutes: 240, label: "4h" },
] as const;

type Point = { x: number; y: number };

type DurationDialProps = {
  value: number;
  goalMinutes: number;
  goalComplete: boolean;
  onChange: (minutes: number) => void;
  onCommit: () => void;
};

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function valueRatio(minutes: number) {
  const clampedMinutes = clamp(minutes, MIN_DURATION_MINUTES, MAX_DURATION_MINUTES);
  for (let index = 1; index < SCALE_ANCHORS.length; index += 1) {
    const start = SCALE_ANCHORS[index - 1];
    const end = SCALE_ANCHORS[index];
    if (clampedMinutes > end.minutes) continue;
    const progress = (clampedMinutes - start.minutes) / (end.minutes - start.minutes);
    return start.ratio + progress * (end.ratio - start.ratio);
  }
  return 1;
}

function minutesForRatio(ratio: number) {
  const clampedRatio = clamp(ratio, 0, 1);
  for (let index = 1; index < SCALE_ANCHORS.length; index += 1) {
    const start = SCALE_ANCHORS[index - 1];
    const end = SCALE_ANCHORS[index];
    if (clampedRatio > end.ratio) continue;
    const progress = (clampedRatio - start.ratio) / (end.ratio - start.ratio);
    return start.minutes + progress * (end.minutes - start.minutes);
  }
  return MAX_DURATION_MINUTES;
}

function pointOnCircle(radius: number, angle: number): Point {
  const radians = (angle * Math.PI) / 180;
  return {
    x: CENTER_X + radius * Math.cos(radians),
    y: CENTER_Y + radius * Math.sin(radians),
  };
}

function arcPath(radius: number, startAngle: number, endAngle: number) {
  const start = pointOnCircle(radius, startAngle);
  const end = pointOnCircle(radius, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

function angleForMinutes(minutes: number) {
  return START_ANGLE + valueRatio(minutes) * SWEEP_ANGLE;
}

function snapMinutes(minutes: number) {
  return clamp(
    Math.round(minutes / STEP_MINUTES) * STEP_MINUTES,
    MIN_DURATION_MINUTES,
    MAX_DURATION_MINUTES,
  );
}

export function DurationDial({
  value,
  goalMinutes,
  goalComplete,
  onChange,
  onCommit,
}: DurationDialProps) {
  const dialRef = useRef<HTMLDivElement>(null);
  const selectedAngle = angleForMinutes(value);
  const selectedPath = arcPath(ARC_RADIUS, START_ANGLE, selectedAngle);
  const goalIsReachable = goalMinutes >= MIN_DURATION_MINUTES && goalMinutes <= MAX_DURATION_MINUTES;
  const reachedGoal = goalComplete || (goalIsReachable && value >= goalMinutes);
  const goalAngle = goalComplete ? START_ANGLE : angleForMinutes(goalMinutes);
  const goalPoint = pointOnCircle(ARC_RADIUS, goalAngle);
  const handlePoint = pointOnCircle(ARC_RADIUS, selectedAngle);
  const remainingMinutes = Math.max(0, goalMinutes - value);

  const updateFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = dialRef.current?.getBoundingClientRect();
    if (!bounds) return;

    const local = {
      x: ((event.clientX - bounds.left) / bounds.width) * 320,
      y: ((event.clientY - bounds.top) / bounds.height) * 282,
    };
    const pointerAngle = ((Math.atan2(local.y - CENTER_Y, local.x - CENTER_X) * 180) / Math.PI + 360) % 360;
    let delta = (pointerAngle - START_ANGLE + 360) % 360;

    // The dial leaves a deliberate gap at the bottom. Pointer positions in that
    // gap resolve to the nearest endpoint instead of wrapping unpredictably.
    if (delta > SWEEP_ANGLE) delta = delta < 315 ? SWEEP_ANGLE : 0;

    onChange(snapMinutes(minutesForRatio(delta / SWEEP_ANGLE)));
  };

  const adjust = (change: number) => {
    const nextValue = snapMinutes(value + change);
    if (nextValue === value) return;
    onChange(nextValue);
    onCommit();
  };

  const setValue = (nextValue: number) => {
    const snappedValue = snapMinutes(nextValue);
    if (snappedValue === value) return;
    onChange(snappedValue);
    onCommit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keyValues: Partial<Record<string, number>> = {
      ArrowDown: value - STEP_MINUTES,
      ArrowLeft: value - STEP_MINUTES,
      ArrowRight: value + STEP_MINUTES,
      ArrowUp: value + STEP_MINUTES,
      PageDown: value - 30,
      PageUp: value + 30,
      Home: MIN_DURATION_MINUTES,
      End: MAX_DURATION_MINUTES,
    };
    const nextValue = keyValues[event.key];
    if (nextValue === undefined) return;
    event.preventDefault();
    setValue(nextValue);
  };

  const status = goalComplete
    ? "Today complete"
    : reachedGoal
      ? "Goal reached"
      : goalMinutes > MAX_DURATION_MINUTES
        ? "Keep building"
        : `${formatExposureDuration(remainingMinutes)} to today`;

  return (
    <div className={cn(styles.root, reachedGoal && styles.reached)}>
      <div
        ref={dialRef}
        role="slider"
        tabIndex={0}
        aria-label="Time spent with the language"
        aria-valuemin={MIN_DURATION_MINUTES}
        aria-valuemax={MAX_DURATION_MINUTES}
        aria-valuenow={value}
        aria-valuetext={formatExposureDuration(value)}
        className={styles.dialFrame}
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          updateFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) updateFromPointer(event);
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          updateFromPointer(event);
          event.currentTarget.releasePointerCapture(event.pointerId);
          onCommit();
        }}
      >
        <svg
          viewBox="0 0 320 282"
          aria-hidden="true"
          className={styles.dial}
        >
          <path className={styles.track} d={arcPath(ARC_RADIUS, START_ANGLE, START_ANGLE + SWEEP_ANGLE)} />
          {(goalComplete || goalIsReachable) && (
            <path
              className={styles.enoughZone}
              d={arcPath(ARC_RADIUS, goalAngle, START_ANGLE + SWEEP_ANGLE)}
            />
          )}
          <path
            className={cn(styles.selectedArc, reachedGoal && styles.selectedArcReached)}
            d={selectedPath}
          />

          {MARKERS.map((marker) => {
            const angle = angleForMinutes(marker.minutes);
            const inner = pointOnCircle(ARC_RADIUS - 17, angle);
            const outer = pointOnCircle(ARC_RADIUS + 8, angle);
            const label = pointOnCircle(ARC_RADIUS + 27, angle);
            return (
              <g key={marker.minutes} className={styles.marker}>
                <line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
                <text x={label.x} y={label.y}>{marker.label}</text>
              </g>
            );
          })}

          {!goalComplete && goalIsReachable && (
            <g className={styles.goalMarker} aria-hidden="true">
              <circle cx={goalPoint.x} cy={goalPoint.y} r="8" />
              <circle cx={goalPoint.x} cy={goalPoint.y} r="3" />
            </g>
          )}

          <circle
            className={cn(styles.handleHalo, reachedGoal && styles.handleHaloReached)}
            cx={handlePoint.x}
            cy={handlePoint.y}
            r="13"
          />
          <circle
            className={cn(styles.handle, reachedGoal && styles.handleReached)}
            cx={handlePoint.x}
            cy={handlePoint.y}
            r="8"
          />
        </svg>

        <output className={styles.readout} aria-live="off">
          <span className={styles.value}>{formatExposureDuration(value)}</span>
          <span className={styles.status}>
            {reachedGoal && <Check className="size-4" />}
            {status}
          </span>
        </output>
      </div>

      <div className={styles.stepControls}>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => adjust(-STEP_MINUTES)}
          disabled={value <= MIN_DURATION_MINUTES}
          aria-label="Subtract five minutes"
        >
          <Minus />
        </button>
        <span aria-hidden="true">5 min</span>
        <button
          type="button"
          className={styles.stepButton}
          onClick={() => adjust(STEP_MINUTES)}
          disabled={value >= MAX_DURATION_MINUTES}
          aria-label="Add five minutes"
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
