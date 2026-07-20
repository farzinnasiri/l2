"use client";

import { Check, CircleDot, Radio, Waves } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExposureChannel, TrainingRhythm } from "@/domains/learning-profile/model";

const RHYTHMS: Array<{ id: TrainingRhythm; title: string; detail: string; icon: typeof Waves }> = [
  { id: "pulse", title: "Pulse", detail: "Deep training days with lighter consolidation between.", icon: Waves },
  { id: "flow", title: "Flow", detail: "A balanced mix of language work on most active days.", icon: Radio },
  { id: "immersion", title: "Immersion", detail: "Broad input and output whenever you train.", icon: CircleDot },
];

const EXPOSURE: Array<{ id: ExposureChannel; title: string }> = [
  { id: "l2_only", title: "Mostly inside learning tools" },
  { id: "media", title: "Media and reading" },
  { id: "people", title: "People and community" },
  { id: "work_study", title: "Work or study" },
  { id: "local_environment", title: "Daily life around me" },
];

export function LanguageLifeStep({
  rhythm,
  exposure,
  onRhythmChange,
  onExposureChange,
}: {
  rhythm: TrainingRhythm;
  exposure: ExposureChannel[];
  onRhythmChange: (value: TrainingRhythm) => void;
  onExposureChange: (value: ExposureChannel[]) => void;
}) {
  const toggleExposure = (id: ExposureChannel) => {
    if (id === "l2_only") {
      onExposureChange(["l2_only"]);
      return;
    }
    const withoutOnly = exposure.filter((value) => value !== "l2_only");
    const next = withoutOnly.includes(id) ? withoutOnly.filter((value) => value !== id) : [...withoutOnly, id];
    onExposureChange(next.length ? next : ["l2_only"]);
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8 px-4 pb-32">
      <div className="space-y-2 text-center">
        <h2 className="text-3xl font-bold">How does language fit your life?</h2>
        <p className="text-muted-foreground">L2 will shape Activities around your rhythm and the exposure you already get.</p>
      </div>

      <div>
        <h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">Training rhythm</h3>
        <div className="grid gap-3">
          {RHYTHMS.map((option) => {
            const Icon = option.icon;
            const selected = rhythm === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onRhythmChange(option.id)}
                className={cn(
                  "flex min-h-20 items-center gap-4 rounded-2xl border p-4 text-left transition-colors",
                  selected ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted/30",
                )}
              >
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{option.title}</span>
                  <span className="mt-0.5 block text-sm leading-5 text-muted-foreground">{option.detail}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-xs font-bold uppercase text-muted-foreground">Where you already meet the language</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {EXPOSURE.map((option) => {
            const selected = exposure.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => toggleExposure(option.id)}
                className={cn(
                  "flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors",
                  selected ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted/30",
                )}
              >
                {option.title}
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", selected && "border-primary bg-primary text-primary-foreground")}>
                  {selected && <Check className="size-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
