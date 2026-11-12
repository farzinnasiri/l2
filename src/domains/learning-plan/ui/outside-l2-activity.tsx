"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactElement } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  Ear,
  FileText,
  Focus,
  Headphones,
  Music2,
  Plus,
  Podcast,
  Radio,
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
import { cn, formatCount } from "@/lib/utils";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import {
  COMPREHENSION_LEVELS,
  EXPOSURE_ATTENTION_MODES,
  EXPOSURE_SOURCES,
  EXPOSURE_SUBTITLE_MODES,
  EXPOSURE_TOPICS,
  effectiveExposureMinutes,
  formatExposureDuration,
  type ComprehensionLevel,
  type ExposureAttentionMode,
  type ExposureSource,
  type ExposureSubtitleMode,
} from "../exposure";
import {
  durationIndexForMinutes,
  durationMinutesAtIndex,
} from "../duration-options";
import styles from "./outside-l2-activity.module.css";
import { DurationDial, MAX_DURATION_MINUTES } from "./duration-dial";
import { MOTION_EASE_OUT } from "@/platform/sensory/motion";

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
type LogStep = 0 | 1 | 2 | 3;

// Outside time can be watching, reading, talking or listening, so the steps
// ask about attention and understanding without assuming an activity.
const STEP_TITLES = ["How long?", "How closely were you paying attention?", "How much could you follow?", "What was it? (optional)"] as const;

const SHORT_LEVEL_LABELS = [
  "Hardly any",
  "A few parts",
  "The gist",
  "Most",
  "Nearly all",
];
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

const ATTENTION_ICONS: Record<ExposureAttentionMode, LucideIcon> = {
  focused: Focus,
  casual: Ear,
  background: Radio,
};

function progressCopy(summary: OutsideL2Summary) {
  if (summary.completed)
    return `${formatExposureDuration(summary.durationMinutes)} added · today is covered`;
  if (summary.durationMinutes > 0)
    return `${formatExposureDuration(summary.durationMinutes)} added today`;
  return summary.suggestedMinutes
    ? `About ${formatExposureDuration(summary.suggestedMinutes)} today`
    : "Add some time today";
}

function OptionalSectionButton({
  sectionKey,
  activeSection,
  icon: Icon,
  title,
  summary,
  onToggle,
}: {
  sectionKey: OptionalSectionKey;
  activeSection: OptionalSectionKey | null;
  icon: LucideIcon;
  title: string;
  summary: string;
  onToggle: (section: OptionalSectionKey) => void;
}) {
  const open = activeSection === sectionKey;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls="exposure-optional-details"
      onClick={() => onToggle(sectionKey)}
      className={cn(
        "flex min-h-14 min-w-0 items-center gap-1.5 rounded-lg border px-2 text-left transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2 sm:px-3",
        open
          ? "border-primary bg-primary/8"
          : "border-border hover:bg-muted/50",
      )}
    >
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full transition-colors duration-[var(--duration-fast)]",
          open
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold sm:text-sm">{title}</span>
        <span className="hidden truncate text-[11px] text-muted-foreground sm:block">
          {summary}
        </span>
      </span>
      <ChevronDown
        className={cn(
          "hidden size-3.5 shrink-0 text-muted-foreground transition-transform duration-[var(--duration-ui)] ease-[var(--ease-out-quint)] motion-reduce:transition-none sm:block",
          open && "rotate-180",
        )}
      />
    </button>
  );
}

export function OutsideL2Activity({
  summary,
  context,
  trigger,
}: {
  summary: OutsideL2Summary;
  context: LogContext;
  trigger?: ReactElement;
}) {
  const logExposure = useMutation(
    api.domains.learning_plan.exposure_interface.log,
  );
  const removeExposure = useMutation(
    api.domains.learning_plan.exposure_interface.remove,
  );
  const { playSound } = useSoundEffects();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<LogStep>(0);
  const [direction, setDirection] = useState(1);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const initialDuration = durationMinutesAtIndex(
    durationIndexForMinutes(
      Math.min(MAX_DURATION_MINUTES, Math.max(15, summary.suggestedMinutes)),
    ),
  );
  const [durationMinutes, setDurationMinutes] =
    useState<number>(initialDuration);
  const [comprehensionLevel, setComprehensionLevel] =
    useState<ComprehensionLevel | null>(null);
  const [attentionMode, setAttentionMode] =
    useState<ExposureAttentionMode | null>(null);
  const [activeSection, setActiveSection] = useState<OptionalSectionKey | null>(
    null,
  );
  const [source, setSource] = useState<ExposureSource | null>(null);
  const [subtitleMode, setSubtitleMode] =
    useState<ExposureSubtitleMode>("none");
  const [topics, setTopics] = useState<string[]>([]);
  const [customTopic, setCustomTopic] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const effectiveMinutes = useMemo(
    () => effectiveExposureMinutes(durationMinutes, comprehensionLevel ?? undefined),
    [comprehensionLevel, durationMinutes],
  );

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, step]);

  const moveToStep = (next: LogStep) => {
    setDirection(next > step ? 1 : -1);
    setStep(next);
    scrollRef.current?.scrollTo({ top: 0 });
    playSound(next > step ? "navigation.forward" : "navigation.backward");
  };
  const projectedProgress = Math.min(
    1,
    (summary.effectiveMinutes + effectiveMinutes) /
      summary.targetEffectiveMinutes,
  );
  const selectedSource = EXPOSURE_SOURCES.find((item) => item.value === source);
  const selectedSubtitle = EXPOSURE_SUBTITLE_MODES.find(
    (item) => item.value === subtitleMode,
  );
  const selectedSourceLabel = selectedSource
    ? source === "film_tv"
      ? `${selectedSource.label} · ${subtitleMode === "learning_language" ? context.languageLabel : selectedSubtitle?.label} subtitles`
      : selectedSource.label
    : "Where it came from";
  const selectedTopicSummary =
    topics.length === 0
      ? "What it was about"
      : topics.length === 1
        ? topics[0]
        : `${formatCount(topics.length, "topic")} selected`;
  const noteSummary = note.trim() ? "Note added" : "Anything worth remembering";
  const chooseComprehension = (level: ComprehensionLevel) => {
    if (level === comprehensionLevel) return;
    setComprehensionLevel(level);
    playSound("interaction.subtle");
  };

  const chooseSource = (value: ExposureSource) => {
    setSource((current) => {
      const nextSource = current === value ? null : value;
      if (nextSource !== "film_tv") setSubtitleMode("none");
      return nextSource;
    });
    playSound("interaction.toggle");
  };

  const toggleTopic = (topic: string) => {
    setTopics((current) =>
      current.includes(topic)
        ? current.filter((item) => item !== topic)
        : current.length < 8
          ? [...current, topic]
          : current,
    );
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
    setStep(0);
    setDurationMinutes(initialDuration);
    setComprehensionLevel(null);
    setAttentionMode(null);
    setActiveSection(null);
    setSource(null);
    setSubtitleMode("none");
    setTopics([]);
    setCustomTopic("");
    setNote("");
  };

  const submit = async () => {
    if (saving || attentionMode === null) return;
    setSaving(true);
    try {
      const entryId = await logExposure({
        learningProfileId: context.learningProfileId,
        localDate: context.localDate,
        timeZone: context.timeZone,
        durationMinutes,
        comprehensionLevel: comprehensionLevel ?? undefined,
        attentionMode,
        source: source ?? undefined,
        subtitleMode: source === "film_tv" ? subtitleMode : undefined,
        topics,
        note: note.trim() || undefined,
      });
      playSound("notification.success");
      setOpen(false);
      reset();
      toast.success(
        `${formatExposureDuration(durationMinutes)} of ${context.languageLabel} added`,
        {
          description:
            comprehensionLevel === null
              ? "Time recorded. Add an understanding estimate next time to count it toward your daily goal."
              : projectedProgress >= 1
              ? "That is enough for today."
              : "Your Battery and consistency have been updated.",
          duration: 8000,
          action: {
            label: "Undo",
            onClick: () =>
              void removeExposure({
                learningProfileId: context.learningProfileId,
                entryId,
              })
                .then(() => {
                  playSound("interaction.confirm");
                  toast("Time removed");
                })
                .catch(() => {
                  playSound("notification.error");
                  toast.error("Couldn’t remove that time.");
                }),
          },
        },
      );
    } catch (reason) {
      playSound("notification.error");
      toast.error(
        reason instanceof Error ? reason.message : "Could not save this time",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0) moveToStep(1);
    else if (step === 1 && attentionMode !== null) moveToStep(2);
    else if (step === 2) moveToStep(3);
    else if (step === 3) void submit();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (saving && !next) return;
      setOpen(next);
      if (!next) reset();
    }}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <section className="mt-4" aria-labelledby="outside-l2-heading">
          <div className="mb-3 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
            <span id="outside-l2-heading">
              {context.languageLabel} in your day
            </span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] uppercase tracking-[0.08em]">
              <AdaptiveText id="plan.optional" />
            </span>
          </div>
          <DialogTrigger asChild>
            <button
              type="button"
              className="group flex min-h-16 w-full items-center gap-3 border-y border-border/60 px-3 py-2 text-left transition-[background-color,color,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] hover:bg-muted/35 active:scale-[0.99] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4"
            >
              <span
                className={cn(
                  "relative grid size-10 shrink-0 place-items-center rounded-full",
                  summary.completed
                    ? "bg-primary text-primary-foreground"
                    : "bg-primary/10 text-primary",
                )}
              >
                {summary.completed ? (
                  <Check className="size-5" />
                ) : (
                  <Headphones className="size-5" />
                )}
                {!summary.completed && (
                  <svg
                    className="absolute inset-0 -rotate-90"
                    viewBox="0 0 40 40"
                    aria-hidden="true"
                  >
                    <circle
                      cx="20"
                      cy="20"
                      r="18.5"
                      fill="none"
                      stroke="currentColor"
                      strokeOpacity="0.12"
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="18.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      pathLength="1"
                      strokeDasharray="1"
                      strokeDashoffset={1 - summary.progress}
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  Spend time with {context.languageLabel}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {progressCopy(summary)}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                <Plus className="size-3.5" /> Add
              </span>
            </button>
          </DialogTrigger>
        </section>
      )}

      <DialogContent
        overlayClassName="z-[110]"
        aria-describedby={undefined}
        className="z-[111] max-h-[min(90dvh,38rem)] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-xl"
      >
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 max-h-[min(90dvh,38rem)] flex-col"
        >
          <DialogHeader className="shrink-0 border-b border-border/70 px-5 py-4 text-left sm:px-6">
            <span className="text-xs font-semibold text-muted-foreground">
              Add time <span aria-hidden="true">·</span> {step + 1} of 4
            </span>
            <DialogTitle ref={titleRef} tabIndex={-1} className="pr-10 text-xl tracking-[-0.025em] outline-none">
              {STEP_TITLES[step]}
            </DialogTitle>
          </DialogHeader>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-5 sm:px-6">
            <AnimatePresence initial={false} mode="wait" custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={{
                  enter: (travel: number) => ({ opacity: 0, x: reduceMotion ? 0 : travel * 16 }),
                  center: { opacity: 1, x: 0 },
                  exit: (travel: number) => ({ opacity: 0, x: reduceMotion ? 0 : travel * -12 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: reduceMotion ? 0 : 0.18, ease: MOTION_EASE_OUT }}
                className="min-h-44"
              >
              {step === 0 && (
              <fieldset>
                <legend className="sr-only">Duration</legend>
                <DurationDial
                  value={durationMinutes}
                  suggestedMinutes={summary.suggestedMinutes}
                  goalComplete={summary.completed}
                  onChange={setDurationMinutes}
                  onCommit={() => playSound("interaction.subtle")}
                />
              </fieldset>
              )}

              {step === 2 && (
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Understanding</legend>
                <div
                  className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                  role="group"
                  aria-label="Comprehension level"
                >
                  {COMPREHENSION_LEVELS.map((level, index) => {
                    const selected = comprehensionLevel === level.value;
                    return (
                      <button
                        key={level.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => chooseComprehension(level.value)}
                        className={cn(
                          "min-h-16 rounded-xl border px-2 py-2 text-center transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                          selected
                            ? "border-current bg-current/8"
                            : "border-border text-muted-foreground hover:bg-muted/50",
                        )}
                        style={
                          selected
                            ? { color: COMPREHENSION_COLORS[index] }
                            : undefined
                        }
                      >
                        <span className="block text-[11px] font-semibold leading-tight sm:text-xs">
                          {SHORT_LEVEL_LABELS[index]}
                        </span>
                        <span className="mt-1 block text-[11px] font-medium opacity-80 sm:text-[11px]">
                          ≈ {level.percentage}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              )}

              {step === 1 && (
              <fieldset className="space-y-2.5">
                <legend className="sr-only">Attention</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {EXPOSURE_ATTENTION_MODES.map((mode) => {
                    const Icon = ATTENTION_ICONS[mode.value];
                    const selected = attentionMode === mode.value;
                    return (
                      <button
                        key={mode.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (selected) return;
                          setAttentionMode(mode.value);
                          playSound("interaction.toggle");
                        }}
                        className={cn(
                          "flex min-h-18 items-center gap-3 rounded-xl border p-3 text-left transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-24 sm:flex-col sm:items-start sm:gap-2",
                          selected
                            ? "border-primary bg-primary/8"
                            : "border-border hover:bg-muted/50",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-full",
                            selected
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold sm:text-sm">
                            {mode.label}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                            {mode.detail}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              )}

              {step === 3 && (
              <section aria-label="Optional details" className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <OptionalSectionButton
                    sectionKey="source"
                    activeSection={activeSection}
                    icon={
                      selectedSource
                        ? SOURCE_ICONS[selectedSource.value]
                        : AudioLines
                    }
                    title="Source"
                    summary={selectedSourceLabel}
                    onToggle={toggleSection}
                  />
                  <OptionalSectionButton
                    sectionKey="topics"
                    activeSection={activeSection}
                    icon={Tags}
                    title="Topics"
                    summary={selectedTopicSummary}
                    onToggle={toggleSection}
                  />
                  <OptionalSectionButton
                    sectionKey="note"
                    activeSection={activeSection}
                    icon={FileText}
                    title="Note"
                    summary={noteSummary}
                    onToggle={toggleSection}
                  />
                </div>

                <div
                  id="exposure-optional-details"
                  className={cn(
                    styles.disclosure,
                    activeSection && styles.disclosureOpen,
                  )}
                  aria-hidden={!activeSection}
                  inert={!activeSection}
                >
                  <div>
                    <div className="rounded-lg border border-border/70 bg-muted/20 p-3">
                      {activeSection === "source" && (
                        <>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {EXPOSURE_SOURCES.map((item) => {
                              const Icon = SOURCE_ICONS[item.value];
                              return (
                                <button
                                  key={item.value}
                                  type="button"
                                  aria-pressed={source === item.value}
                                  onClick={() => chooseSource(item.value)}
                                  className={cn(
                                    "flex min-h-14 flex-col items-center justify-center rounded-lg border p-2 text-center transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    source === item.value
                                      ? "border-primary bg-primary/8 text-primary"
                                      : "border-border bg-background hover:bg-muted/60",
                                  )}
                                >
                                  <Icon className="size-4" />
                                  <span className="mt-1 text-[11px] font-semibold sm:text-[11px]">
                                    {item.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {source === "film_tv" && (
                            <fieldset className="mt-3 space-y-2">
                              <legend className="text-xs font-semibold">
                                Subtitles
                              </legend>
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {EXPOSURE_SUBTITLE_MODES.map((mode) => {
                                  const label =
                                    mode.value === "learning_language"
                                      ? context.languageLabel
                                      : mode.label;
                                  return (
                                    <button
                                      key={mode.value}
                                      type="button"
                                      aria-pressed={subtitleMode === mode.value}
                                      onClick={() => {
                                        if (subtitleMode === mode.value) return;
                                        setSubtitleMode(mode.value);
                                        playSound("interaction.toggle");
                                      }}
                                      className={cn(
                                        "min-h-9 rounded-md border px-2 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                        subtitleMode === mode.value
                                          ? "border-primary bg-primary/8 text-primary"
                                          : "border-border bg-background hover:bg-muted/60",
                                      )}
                                    >
                                      {label}
                                    </button>
                                  );
                                })}
                              </div>
                            </fieldset>
                          )}
                        </>
                      )}

                      {activeSection === "topics" && (
                        <>
                          <div className="flex flex-wrap gap-2">
                            {EXPOSURE_TOPICS.map((topic) => (
                              <button
                                key={topic.value}
                                type="button"
                                aria-pressed={topics.includes(topic.value)}
                                onClick={() => toggleTopic(topic.value)}
                                className={cn(
                                  "flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-[var(--duration-fast)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  topics.includes(topic.value)
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border bg-background hover:bg-muted",
                                )}
                              >
                                <span aria-hidden="true">{topic.emoji}</span>
                                {topic.label}
                              </button>
                            ))}
                            {topics
                              .filter(
                                (topic) =>
                                  !EXPOSURE_TOPICS.some(
                                    (preset) => preset.value === topic,
                                  ),
                              )
                              .map((topic) => (
                                <button
                                  key={topic}
                                  type="button"
                                  onClick={() => toggleTopic(topic)}
                                  className="min-h-9 rounded-full border border-primary bg-primary/10 px-3 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {topic} ×
                                </button>
                              ))}
                          </div>
                          <div className="mt-3 flex gap-2">
                            <Input
                              value={customTopic}
                              onChange={(event) =>
                                setCustomTopic(event.target.value)
                              }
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
                              disabled={
                                !customTopic.trim() || topics.length >= 8
                              }
                              aria-label="Add topic"
                            >
                              <Plus className="size-4" />
                            </Button>
                          </div>
                        </>
                      )}

                      {activeSection === "note" && (
                        <>
                          <label htmlFor="exposure-note" className="sr-only">
                            Note
                          </label>
                          <Textarea
                            id="exposure-note"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            maxLength={500}
                            placeholder="A creator, phrase, or moment worth remembering…"
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </section>
              )}
              </motion.div>
            </AnimatePresence>
          </div>

          <DialogFooter className="shrink-0 flex-row items-center justify-between border-t border-border/70 bg-background px-5 py-3 sm:px-6">
            {step > 0 ? (
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                onClick={() => moveToStep((step - 1) as LogStep)}
              >
                Back
              </Button>
            ) : <span />}
            <div className="flex items-center gap-2">
              {(step === 1 || step === 2) && attentionMode !== null && (
                <Button type="button" variant="ghost" disabled={saving} onClick={() => void submit()}>
                  Save now
                </Button>
              )}
              <Button
                type="submit"
                disabled={saving || (step === 1 && attentionMode === null)}
                className="min-w-28 rounded-full"
              >
                {saving ? (
                  <Clock3 className="size-4 animate-spin" />
                ) : step === 3 ? (
                  <Check className="size-4" />
                ) : null}
                {saving
                  ? "Saving…"
                  : step === 3
                    ? `Add ${formatExposureDuration(durationMinutes)}`
                    : "Continue"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
