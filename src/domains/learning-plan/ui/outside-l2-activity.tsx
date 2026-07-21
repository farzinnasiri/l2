"use client";

import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import {
  AudioLines,
  Check,
  ChevronDown,
  Clock3,
  Eye,
  EyeOff,
  Headphones,
  Plus,
  Tag,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  COMPREHENSION_LEVELS,
  EXPOSURE_SOURCES,
  EXPOSURE_TOPICS,
  effectiveExposureMinutes,
  formatExposureDuration,
  type ComprehensionLevel,
  type ExposureSource,
} from "../exposure";
import styles from "./outside-l2-activity.module.css";

type OutsideL2Summary = {
  durationMinutes: number;
  effectiveMinutes: number;
  targetEffectiveMinutes: number;
  suggestedMinutes: number;
  entryCount: number;
  progress: number;
  completed: boolean;
};

type LogContext = {
  learningProfileId: Id<"learningProfiles">;
  localDate: string;
  timeZone: string;
  languageLabel: string;
};

const DURATION_PRESETS = [15, 30, 60, 90];
const SHORT_LEVEL_LABELS = ["Passive", "Bits", "Gist", "Most", "Full"];

function progressCopy(summary: OutsideL2Summary) {
  if (summary.completed) return `${formatExposureDuration(summary.durationMinutes)} logged · today’s input is covered`;
  if (summary.durationMinutes > 0) return `${formatExposureDuration(summary.durationMinutes)} logged · ${Math.round(summary.progress * 100)}% of today’s goal`;
  return `About ${formatExposureDuration(summary.suggestedMinutes)} today · comprehension adjusts the goal`;
}

export function OutsideL2Activity({ summary, context }: { summary: OutsideL2Summary; context: LogContext }) {
  const logExposure = useMutation(api.exposure.log);
  const removeExposure = useMutation(api.exposure.remove);
  const [open, setOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(Math.min(240, Math.max(15, summary.suggestedMinutes)));
  const [comprehensionLevel, setComprehensionLevel] = useState<ComprehensionLevel>(2);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [source, setSource] = useState<ExposureSource | null>(null);
  const [hadVisuals, setHadVisuals] = useState<boolean | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const comprehension = COMPREHENSION_LEVELS[comprehensionLevel];
  const effectiveMinutes = useMemo(
    () => effectiveExposureMinutes(durationMinutes, comprehensionLevel),
    [comprehensionLevel, durationMinutes],
  );
  const projectedProgress = Math.min(1, (summary.effectiveMinutes + effectiveMinutes) / summary.targetEffectiveMinutes);
  const sliderStyle = {
    "--duration-fill": `${((durationMinutes - 5) / (240 - 5)) * 100}%`,
    "--comprehension-fill": `${(comprehensionLevel / 4) * 100}%`,
  } as CSSProperties;

  const chooseSource = (value: ExposureSource) => {
    setSource((current) => current === value ? null : value);
    const selected = EXPOSURE_SOURCES.find((item) => item.value === value);
    if (selected && source !== value) setHadVisuals(selected.visualDefault);
  };

  const toggleTopic = (topic: string) => {
    setTopics((current) => current.includes(topic)
      ? current.filter((item) => item !== topic)
      : current.length < 8 ? [...current, topic] : current);
  };

  const addCustomTopic = () => {
    const topic = customTopic.trim();
    if (!topic || topics.includes(topic) || topics.length >= 8) return;
    setTopics((current) => [...current, topic]);
    setCustomTopic("");
  };

  const reset = () => {
    setDurationMinutes(Math.min(240, Math.max(15, summary.suggestedMinutes)));
    setComprehensionLevel(2);
    setDetailsOpen(false);
    setSource(null);
    setHadVisuals(null);
    setTopics([]);
    setCustomTopic("");
    setNote("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const entryId = await logExposure({
        learningProfileId: context.learningProfileId,
        localDate: context.localDate,
        timeZone: context.timeZone,
        durationMinutes,
        comprehensionLevel,
        source: source ?? undefined,
        hadVisuals: hadVisuals ?? undefined,
        topics,
        note: note.trim() || undefined,
      });
      setOpen(false);
      reset();
      toast.success(`${formatExposureDuration(durationMinutes)} of ${context.languageLabel} logged`, {
        description: projectedProgress >= 1 ? "That covers today’s outside input." : "Your Battery and consistency have been updated.",
        action: {
          label: "Undo",
          onClick: () => void removeExposure({ learningProfileId: context.learningProfileId, entryId }),
        },
      });
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : "Could not log this exposure");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <section className="mt-4" aria-labelledby="outside-l2-heading">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span id="outside-l2-heading">Outside L2</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-[0.08em]">Optional</span>
        </div>
        <DialogTrigger asChild>
          <button
            type="button"
            className="group flex min-h-16 w-full items-center gap-3 border-y border-border/60 py-2 text-left transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:bg-muted/35 active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className={cn(
              "relative grid size-10 shrink-0 place-items-center rounded-full",
              summary.completed ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
            )}>
              {summary.completed ? <Check className="size-5" /> : <Headphones className="size-5" />}
              {!summary.completed && (
                <svg className="absolute inset-0 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
                  <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" strokeOpacity="0.12" />
                  <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" strokeWidth="1.5" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - summary.progress} strokeLinecap="round" />
                </svg>
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Spend time with real {context.languageLabel}</span>
              <span className="block truncate text-xs text-muted-foreground">{progressCopy(summary)}</span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-primary">{summary.durationMinutes ? "Log more" : "Log input"}</span>
          </button>
        </DialogTrigger>
      </section>

      <DialogContent className="max-h-[min(92dvh,52rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <form onSubmit={submit} style={sliderStyle}>
          <DialogHeader className="border-b border-border/70 px-5 pb-5 pt-6 text-left sm:px-7">
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <AudioLines className="size-4" /> Outside L2
            </div>
            <DialogTitle className="pr-10 text-2xl tracking-[-0.03em]">Log real-world {context.languageLabel}</DialogTitle>
            <DialogDescription>
              Duration and comprehension are enough. Everything else is optional.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-7 px-5 py-6 sm:px-7">
            <fieldset className="space-y-4">
              <legend className="flex w-full items-end justify-between gap-3">
                <span className="text-sm font-semibold">How long?</span>
                <span className="text-2xl font-bold tracking-[-0.04em] tabular-nums">{formatExposureDuration(durationMinutes)}</span>
              </legend>
              <input
                type="range"
                min={5}
                max={240}
                step={5}
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(Number(event.target.value))}
                aria-label="Exposure duration"
                aria-valuetext={formatExposureDuration(durationMinutes)}
                className={cn(styles.range, styles.durationRange)}
              />
              <div className="grid grid-cols-4 gap-2">
                {DURATION_PRESETS.map((minutes) => (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={durationMinutes === minutes}
                    onClick={() => setDurationMinutes(minutes)}
                    className={cn(
                      "min-h-10 rounded-md border px-2 text-xs font-semibold tabular-nums transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      durationMinutes === minutes ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                    )}
                  >
                    {formatExposureDuration(minutes)}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold">How much could you follow?</legend>
              <div className="min-h-[4.75rem] rounded-xl bg-primary/7 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <strong className="text-base">{comprehension.label}</strong>
                  <span className="text-sm font-bold tabular-nums text-primary">≈ {comprehension.percentage}%</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{comprehension.detail}</p>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={1}
                value={comprehensionLevel}
                onChange={(event) => setComprehensionLevel(Number(event.target.value) as ComprehensionLevel)}
                aria-label="Comprehension level"
                aria-valuetext={`${comprehension.label}, about ${comprehension.percentage} percent understood`}
                className={cn(styles.range, styles.comprehensionRange)}
              />
              <TooltipProvider delayDuration={180}>
                <div className="grid grid-cols-5 gap-1">
                  {COMPREHENSION_LEVELS.map((level, index) => (
                    <Tooltip key={level.value}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => setComprehensionLevel(level.value)}
                          className={cn(
                            "min-h-9 truncate rounded-sm px-1 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-[11px]",
                            comprehensionLevel === level.value ? "text-primary" : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {SHORT_LEVEL_LABELS[index]}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        <strong className="block">{level.label} · about {level.percentage}%</strong>
                        <span className="text-muted-foreground">{level.detail}</span>
                      </TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </TooltipProvider>
            </fieldset>

            <div className="border-t border-border/70 pt-2">
              <button
                type="button"
                aria-expanded={detailsOpen}
                onClick={() => setDetailsOpen((value) => !value)}
                className="flex min-h-11 w-full items-center justify-between gap-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex items-center gap-2"><Tag className="size-4 text-primary" /> Add source, topics or a note</span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] motion-reduce:transition-none", detailsOpen && "rotate-180")} />
              </button>
              <div
                className={cn(styles.disclosure, detailsOpen && styles.disclosureOpen)}
                aria-hidden={!detailsOpen}
                inert={!detailsOpen}
              >
                <div>
                  <div className="space-y-6 pb-1 pt-4">
                    <fieldset>
                      <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Source</legend>
                      <div className="flex flex-wrap gap-2">
                        {EXPOSURE_SOURCES.map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            aria-pressed={source === item.value}
                            onClick={() => chooseSource(item.value)}
                            className={cn(
                              "min-h-10 rounded-full border px-3 text-sm font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              source === item.value ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                            )}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </fieldset>

                    <fieldset>
                      <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Did it have visuals?</legend>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { value: true, label: "Yes, I watched", icon: Eye },
                          { value: false, label: "No, audio only", icon: EyeOff },
                        ].map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={String(item.value)}
                              type="button"
                              aria-pressed={hadVisuals === item.value}
                              onClick={() => setHadVisuals((current) => current === item.value ? null : item.value)}
                              className={cn(
                                "flex min-h-12 items-center gap-2 rounded-md border px-3 text-left text-sm font-medium transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                hadVisuals === item.value ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted",
                              )}
                            >
                              <Icon className="size-4" /> {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>

                    <fieldset>
                      <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Topics</legend>
                      <div className="flex flex-wrap gap-2">
                        {EXPOSURE_TOPICS.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            aria-pressed={topics.includes(topic)}
                            onClick={() => toggleTopic(topic)}
                            className={cn(
                              "min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              topics.includes(topic) ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted",
                            )}
                          >
                            {topic}
                          </button>
                        ))}
                        {topics.filter((topic) => !EXPOSURE_TOPICS.includes(topic as (typeof EXPOSURE_TOPICS)[number])).map((topic) => (
                          <button key={topic} type="button" onClick={() => toggleTopic(topic)} className="min-h-9 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {topic} ×
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Input
                          value={customTopic}
                          onChange={(event) => setCustomTopic(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              addCustomTopic();
                            }
                          }}
                          maxLength={40}
                          placeholder="Add your own topic"
                          aria-label="Custom topic"
                        />
                        <Button type="button" variant="outline" size="icon" onClick={addCustomTopic} disabled={!customTopic.trim() || topics.length >= 8} aria-label="Add topic">
                          <Plus className="size-4" />
                        </Button>
                      </div>
                    </fieldset>

                    <div>
                      <label htmlFor="exposure-note" className="mb-2 block text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Note</label>
                      <Textarea id="exposure-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="A phrase, creator, or moment worth remembering…" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="sticky bottom-0 border-t border-border/70 bg-background/95 px-5 py-4 backdrop-blur sm:px-7">
            <div className="flex w-full items-center justify-between gap-4">
              <span className="text-xs text-muted-foreground">
                {projectedProgress >= 1 ? "Covers today’s goal" : `${Math.round(projectedProgress * 100)}% of today’s goal`}
              </span>
              <Button type="submit" disabled={saving} className="min-w-32 rounded-full">
                {saving ? <Clock3 className="size-4 animate-spin" /> : <Headphones className="size-4" />}
                {saving ? "Logging…" : `Log ${formatExposureDuration(durationMinutes)}`}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
