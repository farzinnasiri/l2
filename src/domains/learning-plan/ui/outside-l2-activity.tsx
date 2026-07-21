"use client";

import {
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { useMutation } from "convex/react";
import { toast } from "sonner";
import {
  AudioLines,
  BookOpenText,
  Check,
  ChevronDown,
  CircleEllipsis,
  Clapperboard,
  Clock3,
  FileText,
  Headphones,
  Music2,
  Plus,
  Podcast,
  Smartphone,
  SquarePlay,
  Tags,
  type LucideIcon,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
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
import {
  DurationDial,
  MAX_DURATION_MINUTES,
} from "./duration-dial";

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

type OptionalSectionKey = "source" | "topics" | "note";

const SHORT_LEVEL_LABELS = ["Passive", "Bits", "Gist", "Most", "Full"];
const COMPREHENSION_COLORS = [
  "oklch(0.55 0.025 252)",
  "oklch(0.64 0.16 45)",
  "oklch(0.68 0.14 84)",
  "oklch(0.59 0.13 187)",
  "oklch(0.54 0.15 151)",
] as const;

const SOURCE_ICONS: Record<ExposureSource, LucideIcon> = {
  youtube: SquarePlay,
  film_tv: Clapperboard,
  podcast: Podcast,
  music: Music2,
  audiobook: BookOpenText,
  social_video: Smartphone,
  other: CircleEllipsis,
};

function progressCopy(summary: OutsideL2Summary) {
  if (summary.completed) return `${formatExposureDuration(summary.durationMinutes)} added · today is covered`;
  if (summary.durationMinutes > 0) return `${formatExposureDuration(summary.durationMinutes)} added today`;
  return summary.suggestedMinutes ? `About ${formatExposureDuration(summary.suggestedMinutes)} today` : "Add some time today";
}

function OptionalSection({
  sectionKey,
  activeSection,
  icon: Icon,
  title,
  summary,
  onToggle,
  children,
}: {
  sectionKey: OptionalSectionKey;
  activeSection: OptionalSectionKey | null;
  icon: LucideIcon;
  title: string;
  summary: string;
  onToggle: (section: OptionalSectionKey) => void;
  children: ReactNode;
}) {
  const open = activeSection === sectionKey;
  return (
    <section className="border-t border-border/70">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`exposure-${sectionKey}`}
        onClick={() => onToggle(sectionKey)}
        className="flex min-h-14 w-full items-center gap-3 rounded-sm py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-[var(--duration-fast)]",
          open ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}>
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block truncate text-xs text-muted-foreground">{summary}</span>
        </span>
        <ChevronDown className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] motion-reduce:transition-none",
          open && "rotate-180",
        )} />
      </button>
      <div
        id={`exposure-${sectionKey}`}
        className={cn(styles.disclosure, open && styles.disclosureOpen)}
        aria-hidden={!open}
        inert={!open}
      >
        <div>
          <div className="pb-5 pl-12 pt-2">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function OutsideL2Activity({ summary, context }: { summary: OutsideL2Summary; context: LogContext }) {
  const logExposure = useMutation(api.domains.learning_plan.exposure_interface.log);
  const removeExposure = useMutation(api.domains.learning_plan.exposure_interface.remove);
  const { playSound } = useSoundEffects();
  const [open, setOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState(Math.min(MAX_DURATION_MINUTES, Math.max(15, summary.suggestedMinutes)));
  const [comprehensionLevel, setComprehensionLevel] = useState<ComprehensionLevel>(2);
  const [activeSection, setActiveSection] = useState<OptionalSectionKey | null>(null);
  const [source, setSource] = useState<ExposureSource | null>(null);
  const [topics, setTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const comprehension = COMPREHENSION_LEVELS[comprehensionLevel];
  const effectiveMinutes = useMemo(
    () => effectiveExposureMinutes(durationMinutes, comprehensionLevel),
    [comprehensionLevel, durationMinutes],
  );
  const effectiveMinutesRemaining = Math.max(0, summary.targetEffectiveMinutes - summary.effectiveMinutes);
  const minutesNeededForGoal = effectiveMinutesRemaining === 0
    ? 0
    : Math.ceil((effectiveMinutesRemaining / comprehension.multiplier) / 5) * 5;
  const projectedProgress = Math.min(1, (summary.effectiveMinutes + effectiveMinutes) / summary.targetEffectiveMinutes);
  const selectedSource = EXPOSURE_SOURCES.find((item) => item.value === source);
  const selectedSourceLabel = selectedSource?.label ?? "Where it came from";
  const selectedTopicSummary = topics.length === 0
    ? "What it was about"
    : topics.length === 1
      ? topics[0]
      : `${topics.length} topics selected`;
  const noteSummary = note.trim() ? "Note added" : "Anything worth remembering";
  const sliderStyle = {
    "--comprehension-color": COMPREHENSION_COLORS[comprehensionLevel],
  } as CSSProperties;

  const chooseComprehension = (level: ComprehensionLevel) => {
    if (level === comprehensionLevel) return;
    setComprehensionLevel(level);
    playSound("interaction.subtle");
  };

  const chooseSource = (value: ExposureSource) => {
    setSource((current) => current === value ? null : value);
    playSound("interaction.toggle");
  };

  const toggleTopic = (topic: string) => {
    setTopics((current) => current.includes(topic)
      ? current.filter((item) => item !== topic)
      : current.length < 8 ? [...current, topic] : current);
    playSound("interaction.toggle");
  };

  const addCustomTopic = () => {
    const topic = customTopic.trim();
    if (!topic || topics.includes(topic) || topics.length >= 8) return;
    setTopics((current) => [...current, topic]);
    setCustomTopic("");
    playSound("interaction.confirm");
  };

  const toggleSection = (section: OptionalSectionKey) => {
    const opening = activeSection !== section;
    setActiveSection(opening ? section : null);
    playSound(opening ? "overlay.expand" : "overlay.collapse");
  };

  const reset = () => {
    setDurationMinutes(Math.min(MAX_DURATION_MINUTES, Math.max(15, summary.suggestedMinutes)));
    setComprehensionLevel(2);
    setActiveSection(null);
    setSource(null);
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
        topics,
        note: note.trim() || undefined,
      });
      playSound("notification.success");
      setOpen(false);
      reset();
      toast.success(`${formatExposureDuration(durationMinutes)} of ${context.languageLabel} added`, {
        description: projectedProgress >= 1 ? "That is enough for today." : "Your Battery and consistency have been updated.",
        action: {
          label: "Undo",
          onClick: () => void removeExposure({ learningProfileId: context.learningProfileId, entryId }),
        },
      });
    } catch (reason) {
      playSound("notification.error");
      toast.error(reason instanceof Error ? reason.message : "Could not save this time");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <section className="mt-4" aria-labelledby="outside-l2-heading">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span id="outside-l2-heading">{context.languageLabel} in your day</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-[0.08em]">Optional</span>
        </div>
        <DialogTrigger asChild>
          <button
            type="button"
            className="group flex min-h-16 w-full items-center gap-3 border-y border-border/60 px-3 py-2 text-left transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:bg-muted/35 active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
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
              <span className="block text-sm font-semibold">Spend time with {context.languageLabel}</span>
              <span className="block truncate text-xs text-muted-foreground">{progressCopy(summary)}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
              <Plus className="size-3.5" /> Add
            </span>
          </button>
        </DialogTrigger>
      </section>

      <DialogContent className="max-h-[min(92dvh,52rem)] gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <form onSubmit={submit} style={sliderStyle}>
          <DialogHeader className="border-b border-border/70 px-5 pb-5 pt-6 text-left sm:px-7">
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              <AudioLines className="size-4" /> {context.languageLabel} in your day
            </div>
            <DialogTitle className="pr-10 text-2xl tracking-[-0.03em]">Add {context.languageLabel} time</DialogTitle>
          </DialogHeader>

          <div className="px-5 py-6 sm:px-7">
            <fieldset className="space-y-3 pb-8">
              <legend className="text-sm font-semibold">How long?</legend>
              <DurationDial
                value={durationMinutes}
                goalMinutes={minutesNeededForGoal}
                goalComplete={summary.completed}
                onChange={setDurationMinutes}
                onCommit={() => playSound("interaction.subtle")}
              />
            </fieldset>

            <fieldset className="space-y-4 pb-8">
              <legend className="text-sm font-semibold">How much could you follow?</legend>
              <div className={styles.comprehensionCard}>
                <div className="flex items-center justify-between gap-3">
                  <strong className="text-base">{comprehension.label}</strong>
                  <span className={styles.comprehensionValue}>≈ {comprehension.percentage}%</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{comprehension.detail}</p>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={1}
                value={comprehensionLevel}
                onChange={(event) => chooseComprehension(Number(event.target.value) as ComprehensionLevel)}
                aria-label="Comprehension level"
                aria-valuetext={`${comprehension.label}, about ${comprehension.percentage} percent understood`}
                className={cn(styles.range, styles.comprehensionRange)}
              />
              <TooltipProvider delayDuration={300}>
                <div className={styles.comprehensionLabels}>
                  {COMPREHENSION_LEVELS.map((level, index) => (
                    <Tooltip key={level.value}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => chooseComprehension(level.value)}
                          className={cn(styles.comprehensionLabel, comprehensionLevel === level.value && styles.comprehensionLabelActive)}
                          style={{ "--tick-position": `${(index / 4) * 100}%` } as CSSProperties}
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

            <OptionalSection
              sectionKey="source"
              activeSection={activeSection}
              icon={selectedSource ? SOURCE_ICONS[selectedSource.value] : AudioLines}
              title="What was it?"
              summary={selectedSourceLabel}
              onToggle={toggleSection}
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {EXPOSURE_SOURCES.map((item) => {
                  const Icon = SOURCE_ICONS[item.value];
                  return (
                    <button
                      key={item.value}
                      type="button"
                      aria-pressed={source === item.value}
                      onClick={() => chooseSource(item.value)}
                      className={cn(
                        "flex min-h-16 flex-col items-start justify-between rounded-lg border p-3 text-left transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        source === item.value ? "border-primary bg-primary/8 text-primary" : "border-border hover:bg-muted/60",
                      )}
                    >
                      <Icon className="size-5" />
                      <span className="mt-2 text-xs font-semibold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </OptionalSection>

            <OptionalSection
              sectionKey="topics"
              activeSection={activeSection}
              icon={Tags}
              title="What was it about?"
              summary={selectedTopicSummary}
              onToggle={toggleSection}
            >
              <div className="flex flex-wrap gap-2">
                {EXPOSURE_TOPICS.map((topic) => (
                  <button
                    key={topic.value}
                    type="button"
                    aria-pressed={topics.includes(topic.value)}
                    onClick={() => toggleTopic(topic.value)}
                    className={cn(
                      "flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      topics.includes(topic.value) ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted",
                    )}
                  >
                    <span aria-hidden="true">{topic.emoji}</span>
                    {topic.label}
                  </button>
                ))}
                {topics.filter((topic) => !EXPOSURE_TOPICS.some((preset) => preset.value === topic)).map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => toggleTopic(topic)}
                    className="min-h-10 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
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
                  placeholder="Add your own"
                  aria-label="Custom topic"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={addCustomTopic}
                  disabled={!customTopic.trim() || topics.length >= 8}
                  aria-label="Add topic"
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </OptionalSection>

            <OptionalSection
              sectionKey="note"
              activeSection={activeSection}
              icon={FileText}
              title="Leave a note"
              summary={noteSummary}
              onToggle={toggleSection}
            >
              <label htmlFor="exposure-note" className="sr-only">Note</label>
              <Textarea
                id="exposure-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={500}
                placeholder="A creator, phrase, or moment worth remembering…"
              />
            </OptionalSection>
          </div>

          <DialogFooter className="sticky bottom-0 border-t border-border/70 bg-background/95 px-5 py-4 backdrop-blur sm:px-7">
            <Button type="submit" disabled={saving} className="ml-auto min-w-36 rounded-full">
              {saving ? <Clock3 className="size-4 animate-spin" /> : <Check className="size-4" />}
              {saving ? "Saving…" : `Add ${formatExposureDuration(durationMinutes)}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
