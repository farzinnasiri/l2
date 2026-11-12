"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { motion } from "framer-motion";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

const STAGES = [
  "Looking up how people actually say this",
  "Picking phrases at your level",
  "Putting the set together",
];

const STAGE_PROGRESS = [0.3, 0.62, 0.9];

export function PhrasePackGathering({ place }: { place?: string }) {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    const timers = STAGES.slice(1).map((_, index) => window.setTimeout(
      () => setStage(index + 1),
      (index + 1) * 1700,
    ));
    return () => timers.forEach(window.clearTimeout);
  }, []);

  return (
    <div className="w-full max-w-md space-y-3" aria-label="Gathering phrases" aria-live="polite">
      {place && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          For {place}
        </p>
      )}
      <ul className="space-y-2">
        {STAGES.map((label, index) => {
          const done = index < stage;
          const active = index === stage;
          return (
            <li key={label} className="flex items-center gap-2.5 text-sm">
              <span className={`grid size-5 place-items-center rounded-full ${done ? "bg-primary text-primary-foreground" : active ? "border border-primary" : "border border-border"}`}>
                {done ? <Check className="size-3" strokeWidth={3} /> : active ? (
                  <span className="size-1.5 rounded-full bg-primary animate-pulse" />
                ) : null}
              </span>
              <span className={done ? "text-muted-foreground" : "text-foreground"}>{label}</span>
            </li>
          );
        })}
      </ul>
      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <motion.div
          className="h-full origin-left rounded-full bg-primary/80"
          initial={{ scaleX: 0.08 }}
          animate={{ scaleX: STAGE_PROGRESS[stage] }}
          transition={{ duration: 0.7, ease: MOTION_EASE_OUT }}
        />
      </div>
    </div>
  );
}
