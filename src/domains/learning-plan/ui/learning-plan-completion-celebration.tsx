"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../../../convex/_generated/api";
import { createWideEvent } from "@/platform/observability/wide-events";
import { triggerL2Expression } from "@/platform/sensory/expression-events";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import styles from "./learning-plan-completion-celebration.module.css";

type LearningPlan = NonNullable<
  FunctionReturnType<typeof api.domains.learning_plan.interface.getOverview>["plan"]
>;

type Celebration =
  | {
      id: number;
      kind: "activity";
      activityId: string;
      finishesDay: boolean;
      completedCount: number;
    }
  | {
      id: number;
      kind: "day";
      completedCount: number;
    };

type CompletionSnapshot = {
  completedActivityIds: string[];
  allComplete: boolean;
};

const SNAPSHOT_KEY_PREFIX = "l2:learning-plan-completion:";
const ACTIVITY_CELEBRATION_MS = 1_050;
const DAY_CELEBRATION_MS = 2_650;

const DAY_GLYPHS = [
  { glyph: "à", x: 8, y: 20, rotation: -8, scale: 0.9 },
  { glyph: "ç", x: 27, y: 5, rotation: 5, scale: 0.72 },
  { glyph: "ñ", x: 71, y: 7, rotation: -4, scale: 0.82 },
  { glyph: "ö", x: 91, y: 24, rotation: 7, scale: 1.05 },
  { glyph: "ß", x: 97, y: 67, rotation: -6, scale: 0.78 },
  { glyph: "è", x: 78, y: 91, rotation: 4, scale: 0.92 },
  { glyph: "語", x: 49, y: 98, rotation: -3, scale: 0.72 },
  { glyph: "ş", x: 18, y: 88, rotation: 6, scale: 0.8 },
  { glyph: "ø", x: 2, y: 62, rotation: -5, scale: 1 },
];

function snapshotFor(plan: LearningPlan): CompletionSnapshot {
  const completedActivityIds = plan.activities
    .filter((activity) => activity.status === "completed")
    .map((activity) => String(activity.id));
  return {
    completedActivityIds,
    allComplete: plan.totalCount > 0 && plan.completedCount >= plan.totalCount,
  };
}

function readSnapshot(key: string): CompletionSnapshot | null {
  try {
    const value = window.sessionStorage.getItem(key);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<CompletionSnapshot>;
    if (
      !Array.isArray(parsed.completedActivityIds)
      || typeof parsed.allComplete !== "boolean"
    ) {
      return null;
    }
    return {
      completedActivityIds: parsed.completedActivityIds.filter(
        (id): id is string => typeof id === "string",
      ),
      allComplete: parsed.allComplete,
    };
  } catch {
    return null;
  }
}

function writeSnapshot(key: string, snapshot: CompletionSnapshot) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(snapshot));
  } catch {
    // The in-memory fallback still detects transitions while Home stays mounted.
  }
}

function findActivityRow(activityId: string) {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-learning-activity-id]"),
  ).find((row) => row.dataset.learningActivityId === activityId) ?? null;
}

function ActivityCompletion({ activityId }: { activityId: string }) {
  const [row, setRow] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setRow(findActivityRow(activityId));
  }, [activityId]);

  if (!row) return null;

  return createPortal(
    <div
      className={styles.activityCompletion}
      data-learning-activity-celebration
      aria-hidden="true"
    >
      <span className={styles.activityRowWash} />
      <span className={styles.activityRowTrace}>
        <i />
      </span>
      <span className={styles.activityMarkHalo} />
      <span className={styles.activityMark}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6.5 12.4 3.4 3.4 7.7-8" />
        </svg>
      </span>
      {[0, 1, 2].map((index) => (
        <i
          className={styles.activitySpark}
          key={index}
          style={{ "--index": index } as CSSProperties}
        />
      ))}
    </div>,
    row,
  );
}

function DayCompletion() {
  return (
    <div className={styles.dayCompletion}>
      <span className={styles.dayPaperVeil} />
      <span className={styles.dayHalo} />
      <span className={styles.dayOrbit} />
      <div className={styles.dayConstellation}>
        {DAY_GLYPHS.map(({ glyph, x, y, rotation, scale }, index) => (
          <i
            className={styles.dayGlyph}
            key={glyph}
            style={{
              "--index": index,
              "--glyph-x": `${x}%`,
              "--glyph-y": `${y}%`,
              "--glyph-rotation": `${rotation}deg`,
              "--glyph-scale": scale,
            } as CSSProperties}
          >
            {glyph}
          </i>
        ))}
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <i
            className={styles.dayMote}
            key={index}
            style={{ "--index": index } as CSSProperties}
          />
        ))}
      </div>
      <div className={styles.dayCenter}>
        <motion.div
          className={styles.dayStatement}
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.24, duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
        >
          <motion.span
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.22, duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
          >
            That’s the day.
          </motion.span>
          <motion.strong
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.34, duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
          >
            Nicely done.
          </motion.strong>
          <motion.i
            className={styles.dayRule}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: 1, opacity: 1 }}
            transition={{ delay: 0.52, duration: 0.54, ease: [0.16, 1, 0.3, 1] }}
          />
        </motion.div>
      </div>
    </div>
  );
}

function ReducedMotionConfirmation({ kind }: { kind: Celebration["kind"] }) {
  return (
    <motion.div
      className={styles.reducedMotionToast}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {kind === "activity" ? <Check /> : <Sparkles />}
      <strong>{kind === "activity" ? "Activity complete" : "Nicely done."}</strong>
    </motion.div>
  );
}

export function LearningPlanCompletionCelebration({
  plan,
  expressionTarget = "home-coach",
}: {
  plan: LearningPlan | null;
  expressionTarget?: string;
}) {
  const { playSound } = useSoundEffects();
  const reducedMotion = useReducedMotion();
  const [portalReady, setPortalReady] = useState(false);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const inMemorySnapshots = useRef(new Map<string, CompletionSnapshot>());
  const announcedCelebrationId = useRef<number | null>(null);
  const signature = useMemo(
    () => plan
      ? `${plan.id}:${plan.activities.map((activity) => `${activity.id}:${activity.status}`).join("|")}`
      : "no-plan",
    [plan],
  );

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!plan || plan.totalCount === 0) return;

    const key = `${SNAPSHOT_KEY_PREFIX}${plan.id}`;
    const current = snapshotFor(plan);
    const previous = readSnapshot(key) ?? inMemorySnapshots.current.get(key) ?? null;
    writeSnapshot(key, current);
    inMemorySnapshots.current.set(key, current);
    if (!previous) return;

    const previouslyCompleted = new Set(previous.completedActivityIds);
    const newlyCompleted = current.completedActivityIds.filter(
      (activityId) => !previouslyCompleted.has(activityId),
    );
    if (newlyCompleted.length === 0) return;

    setCelebration({
      id: Date.now(),
      kind: "activity",
      activityId: newlyCompleted.at(-1) ?? newlyCompleted[0],
      finishesDay: current.allComplete && !previous.allComplete,
      completedCount: newlyCompleted.length,
    });
  }, [plan, signature]);

  useEffect(() => {
    if (!celebration) return;

    const timeout = window.setTimeout(() => {
      if (celebration.kind === "activity" && celebration.finishesDay) {
        setCelebration({
          id: Date.now(),
          kind: "day",
          completedCount: celebration.completedCount,
        });
      } else {
        setCelebration(null);
      }
    }, celebration.kind === "activity" ? ACTIVITY_CELEBRATION_MS : DAY_CELEBRATION_MS);
    return () => window.clearTimeout(timeout);
  }, [celebration]);

  useEffect(() => {
    if (!celebration || announcedCelebrationId.current === celebration.id) return;
    announcedCelebrationId.current = celebration.id;

    createWideEvent("learning_plan_completion_celebration")
      .set("completion_celebration.kind", celebration.kind)
      .set(
        "completion_celebration.variant",
        celebration.kind === "activity" ? "row_ink" : "language_constellation",
      )
      .set("completion_celebration.completed_activity_count", celebration.completedCount)
      .success()
      .emit();

    if (celebration.kind === "activity") {
      playSound("notification.success");
      triggerL2Expression("activity_completed", { target: expressionTarget });
    } else {
      playSound("hero.complete");
      triggerL2Expression("day_completed", { target: expressionTarget });
    }
  }, [celebration, expressionTarget, playSound]);

  return (
    <>
      {celebration?.kind === "activity" && !reducedMotion && (
        <ActivityCompletion
          key={celebration.id}
          activityId={celebration.activityId}
        />
      )}

      {portalReady && createPortal(
        <AnimatePresence>
          {celebration && (celebration.kind === "day" || reducedMotion) && (
            <motion.div
              key={celebration.id}
              className={styles.effectLayer}
              initial={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              aria-hidden="true"
            >
              {reducedMotion ? (
                <ReducedMotionConfirmation kind={celebration.kind} />
              ) : (
                <DayCompletion />
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
