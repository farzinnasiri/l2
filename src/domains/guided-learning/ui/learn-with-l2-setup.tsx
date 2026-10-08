"use client";

import { PROFICIENCY_LEVELS, learningContentLevel } from "@/domains/learning-profile/proficiency";

import { useEffect, useMemo, useState } from "react";
import { useAction, useQuery } from "convex/react";
import { AnimatePresence } from "framer-motion";
import {
  BookOpen,
  CalendarClock,
  Check,
  CircleHelp,
  Handshake,
  History,
  ListTree,
  MessageCircleMore,
  MessagesSquare,
  RefreshCcw,
  Scale,
  ScanEye,
  Target,
  type LucideIcon,
} from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { Doc, Id } from "../../../../convex/_generated/dataModel";
import {
  COMMUNICATION_FAMILIES,
} from "@/domains/guided-learning/communication-catalog";
import { LANGUAGE_ESSENTIAL_INDEX } from "@/domains/guided-learning/essentials-index";
import type { GuidedLearningDifficulty } from "@/domains/guided-learning/model";
import {
  guidedLearningTopicRequiresAudio,
  type GuidedLearningSelectionInput,
} from "@/domains/guided-learning/topic";
import { LANGUAGES } from "@/domains/learning-profile/languages";
import { useLanguage } from "@/domains/learning-profile/ui/language-context";
import {
  readGuidedLearningSetupCache,
  writeGuidedLearningSetupCache,
} from "@/domains/guided-learning/client/setup-context-cache";
import {
  SessionSetupActions,
  SessionSetupChoice,
  SessionSetupHeading,
  SessionSetupSegmentedControl,
  SessionSetupShell,
  SessionSetupStage,
  SessionSetupStatus,
  useSessionSetupDirection,
} from "@/domains/coaching/ui/session-setup";
import { cn } from "@/lib/utils";

type Stage =
  | "path"
  | "level"
  | "chapter"
  | "session"
  | "family"
  | "target"
  | "support"
  | "review"
  | "starting";
type Progress = {
  topicId: string;
  lessonCompletedAt?: number;
  passedPracticeSlotIds: string[];
};
const levelLabels = PROFICIENCY_LEVELS.filter((level) => level.id > 0).map((level) => level.title);
const supportOptions: Array<{
  id: GuidedLearningDifficulty;
  label: string;
  detail: string;
}> = [
  { id: "simple", label: "Simple", detail: "smaller steps" },
  { id: "adaptive", label: "Adaptive", detail: "adjusts with you" },
  { id: "challenge", label: "Challenge", detail: "less support" },
];
const communicationIcons: Record<string, LucideIcon> = {
  conversation: MessagesSquare,
  information: CircleHelp,
  repair: RefreshCcw,
  description: ScanEye,
  comparison: Scale,
  narrative: History,
  coordination: CalendarClock,
  negotiation: Handshake,
  explanation: ListTree,
  viewpoint: MessageCircleMore,
};

function Choice(
  props: React.ComponentProps<"button"> & { selected?: boolean },
) {
  const { selected, className, children, ...buttonProps } = props;
  return (
    <button
      {...buttonProps}
      aria-pressed={selected}
      className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-3 text-left transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-[var(--duration-fast)] ease-[var(--ease-out-quint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:enabled:active:scale-100",
        selected
          ? "border-primary/40 bg-primary-soft text-primary-soft-foreground shadow-sm ring-1 ring-primary/15"
          : "border-border/60 bg-background enabled:hover:border-border enabled:hover:bg-muted/35",
        className,
      )}
    >
      <span className="min-w-0">{children}</span>
      {selected ? (
        <span
          data-selection-indicator
          aria-hidden="true"
          className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm"
        >
          <Check className="size-3.5" strokeWidth={2.75} />
        </span>
      ) : null}
    </button>
  );
}

export function LearnWithL2Setup({
  coachSessionId,
  learningActivityId,
  onExit,
  onStarted,
  initialSelection,
  initialDifficulty,
}: {
  coachSessionId: Id<"coachSessions">;
  learningActivityId?: Id<"masteryMissions">;
  onExit: () => void;
  onStarted: (
    sessionId: Id<"guidedLearningSessions">,
    coachSessionId: Id<"coachSessions">,
  ) => void;
  initialSelection?: GuidedLearningSelectionInput;
  initialDifficulty?: GuidedLearningDifficulty;
}) {
  const { language, learningProfileId, profile } = useLanguage();
  const cacheKey = learningProfileId ?? language;
  const liveContext = useQuery(
    api.domains.guided_learning.interface.getSetupContext,
    { coachSessionId },
  ) as
    | {
        languageCode: typeof language;
        proficiencyLevel: number;
        progress: Progress[];
      }
    | undefined;
  const [cachedContext, setCachedContext] = useState(
    () => readGuidedLearningSetupCache(cacheKey),
  );
  useEffect(() => {
    setCachedContext(readGuidedLearningSetupCache(cacheKey));
  }, [cacheKey]);
  useEffect(() => {
    if (!liveContext) return;
    writeGuidedLearningSetupCache(cacheKey, liveContext);
    setCachedContext(liveContext);
  }, [cacheKey, liveContext]);
  const context = liveContext ?? cachedContext;
  const startSession = useAction(
    api.domains.guided_learning.actions_interface.start,
  );
  const presetTopic = initialSelection
    ? LANGUAGE_ESSENTIAL_INDEX.find((item) => item.id === initialSelection.topicId)
    : undefined;
  const [stage, setStage] = useState<Stage>(initialSelection ? "review" : "path");
  const [path, setPath] = useState<"essentials" | "skills">(
    initialSelection?.familyId ? "skills" : "essentials",
  );
  const [levelId, setLevelId] = useState(presetTopic?.levelId ?? 1);
  const [chapterId, setChapterId] = useState<string | null>(presetTopic?.id ?? null);
  const [slotId, setSlotId] = useState<string | null>(
    initialSelection?.mode === "lesson"
      ? "lesson"
      : initialSelection?.practiceSlotId ?? null,
  );
  const [familyId, setFamilyId] = useState(
    initialSelection?.familyId ?? COMMUNICATION_FAMILIES[0].id,
  );
  const [targetId, setTargetId] = useState(
    initialSelection?.targetId ?? COMMUNICATION_FAMILIES[0].targets[0].id,
  );
  const [difficulty, setDifficulty] =
    useState<GuidedLearningDifficulty>(initialDifficulty ?? "adaptive");
  const [error, setError] = useState<string | null>(null);
  const languageCode = context?.languageCode ?? language;
  const currentLevel = learningContentLevel(context?.proficiencyLevel ?? profile?.proficiencyLevel ?? 1);
  const chapterProgress = context?.progress ?? [];
  const topics = useMemo(
    () =>
      LANGUAGE_ESSENTIAL_INDEX.filter(
        (topic) =>
          topic.languageCode === languageCode && topic.levelId === levelId,
      ),
    [languageCode, levelId],
  );
  const topic = topics.find((item) => item.id === chapterId)
    ?? topics.find((item) => !guidedLearningTopicRequiresAudio(item.id))
    ?? topics[0];
  const topicProgress = chapterProgress.find(
    (item) => item.topicId === topic?.id,
  );
  const family =
    COMMUNICATION_FAMILIES.find((item) => item.id === familyId) ??
    COMMUNICATION_FAMILIES[0];
  const communication = family.targets.find((item) => item.id === targetId)
    ?? family.targets[0];
  const mode =
    path === "essentials" &&
    (slotId === "lesson" || (!slotId && !topicProgress?.lessonCompletedAt))
      ? "lesson"
      : "practice";
  const nextSlot = topic
    ? Array.from(
        { length: topic.practiceCount },
        (_, index) => `${topic.id}.practice-${index + 1}`,
      ).find((id) => !topicProgress?.passedPracticeSlotIds.includes(id))
    : null;
  const selectedSlot = path === "essentials"
    ? slotId && slotId !== "lesson" ? slotId : nextSlot ?? null
    : null;
  const order: Stage[] =
    path === "essentials"
      ? ["path", "level", "chapter", "session", "review", "starting"]
      : ["path", "family", "target", "support", "review", "starting"];
  const direction = useSessionSetupDirection(stage, order);
  const progressSteps =
    path === "essentials"
      ? ["Level", "Chapter", "Session", "Review"]
      : ["Area", "Learning Target", "Support", "Review"];
  const progress =
    stage === "path" || stage === "starting"
      ? null
      : {
          steps: progressSteps,
          activeStep: Math.max(0, Math.min(3, order.indexOf(stage) - 1)),
        };

  async function start() {
    const selection: GuidedLearningSelectionInput | null =
      path === "essentials" && topic
        ? {
            mode,
            topicId: topic.id,
            practiceSlotId: mode === "practice" ? selectedSlot : null,
          }
        : communication
          ? {
              mode: "practice",
              topicId: `${languageCode}.communication.${familyId}.${communication.id}.l${currentLevel}`,
              practiceSlotId: null,
              familyId,
              targetId,
            }
          : null;
    if (!selection) return;
    setStage("starting");
    setError(null);
    try {
      const session = (await startSession({
        coachSessionId,
        target: {
          id: selection.topicId,
          categoryId: path === "essentials" ? "language_essentials" : familyId,
          label: path === "essentials" ? topic!.title : communication!.label,
          outcome:
            path === "essentials" ? topic!.outcome : communication!.outcome,
          strategy: path === "essentials" ? "systems" : "communication",
        },
        difficulty: path === "essentials" ? "adaptive" : difficulty,
        learningActivityId,
        clientRequestId: crypto.randomUUID(),
        selection,
      })) as Doc<"guidedLearningSessions"> | null;
      if (!session?.coachSessionId) throw new Error("Session did not start");
      onStarted(session._id, session.coachSessionId);
    } catch {
      setError("L2 could not start this session. Please try again.");
      setStage("review");
    }
  }

  return (
    <SessionSetupShell
      onExit={onExit}
      exitDisabled={stage === "starting"}
      progress={progress}
      scrollKey={stage}
    >
      {stage === "starting" ? (
        <SessionSetupStatus
          title={`Starting ${path === "essentials" ? topic?.title.toLowerCase() : communication?.label.toLowerCase()}`}
          detail={mode}
        />
      ) : (
        <AnimatePresence mode="wait" custom={direction}>
          <SessionSetupStage key={stage} direction={direction}>
            {stage === "path" && (
              <>
                <SessionSetupHeading>Learn with L2</SessionSetupHeading>
                <div className="mt-5 space-y-2">
                  <SessionSetupChoice
                    icon={<BookOpen className="size-4" />}
                    title="Language essentials"
                    description={`${LANGUAGES[languageCode].label}, chapter by chapter`}
                    onClick={() => {
                      setPath("essentials");
                      setLevelId(currentLevel);
                      setStage("level");
                    }}
                  />
                  <SessionSetupChoice
                    icon={<Target className="size-4" />}
                    title="Communication skills"
                    description="Practice something you need to do"
                    onClick={() => {
                      setPath("skills");
                      setStage("family");
                    }}
                  />
                </div>
              </>
            )}
            {stage === "level" && (
              <>
                <SessionSetupHeading>
                  {LANGUAGES[languageCode].label} essentials
                </SessionSetupHeading>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {levelLabels.map((label, index) => {
                    const id = index + 1;
                    const locked = id > currentLevel;
                    const levelTopics = LANGUAGE_ESSENTIAL_INDEX.filter(
                      (item) =>
                        item.languageCode === languageCode &&
                        item.levelId === id,
                    );
                    const complete = levelTopics.filter((item) => {
                      const p = chapterProgress.find(
                        (entry) => entry.topicId === item.id,
                      );
                      return (
                        p?.lessonCompletedAt &&
                        p.passedPracticeSlotIds.length >= item.practiceCount
                      );
                    }).length;
                    return (
                      <Choice
                        key={id}
                        selected={id === levelId}
                        disabled={locked}
                        onClick={() => {
                          setLevelId(id);
                          setChapterId(null);
                        }}
                      >
                        <span className="flex justify-between gap-3 text-sm font-semibold">
                          <span>{label}</span>
                          <span className="text-xs text-muted-foreground">
                            {locked
                              ? "Locked"
                              : id === currentLevel
                                ? "Your level"
                                : `${complete}/${levelTopics.length}`}
                          </span>
                        </span>
                      </Choice>
                    );
                  })}
                </div>
                <SessionSetupActions
                  onBack={() => setStage("path")}
                  onContinue={() => setStage("chapter")}
                />
              </>
            )}
            {stage === "chapter" && (
              <>
                <SessionSetupHeading>
                  {levelLabels[levelId - 1]}
                </SessionSetupHeading>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose a chapter.
                </p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {topics.map((item) => {
                    const p = chapterProgress.find(
                      (entry) => entry.topicId === item.id,
                    );
                    const done =
                      Boolean(p?.lessonCompletedAt) &&
                      p!.passedPracticeSlotIds.length >= item.practiceCount;
                    const needsAudio = guidedLearningTopicRequiresAudio(item.id);
                    return (
                      <Choice
                        key={item.id}
                        selected={item.id === topic?.id}
                        disabled={needsAudio}
                        onClick={() => {
                          setChapterId(item.id);
                          setSlotId(null);
                        }}
                      >
                        <span className="block text-sm font-semibold">
                          {item.title}
                        </span>
                        <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          {needsAudio ? (
                            "Listening and speaking support coming later"
                          ) : done ? (
                            <>
                              <Check className="size-3 text-primary" /> Complete
                            </>
                          ) : p?.lessonCompletedAt ? (
                            `${p.passedPracticeSlotIds.length} of ${item.practiceCount} practices`
                          ) : (
                            `Lesson + ${item.practiceCount} practices`
                          )}
                        </span>
                      </Choice>
                    );
                  })}
                </div>
                <SessionSetupActions
                  onBack={() => setStage("level")}
                  onContinue={() => setStage("session")}
                />
              </>
            )}
            {stage === "session" && topic && (
              <>
                <SessionSetupHeading>{topic.title}</SessionSetupHeading>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  {topic.outcome}
                </p>
                <div className="mt-5 grid gap-2">
                  <Choice
                    selected={
                      !topicProgress?.lessonCompletedAt || slotId === "lesson"
                    }
                    onClick={() => setSlotId("lesson")}
                  >
                    <span className="flex justify-between text-sm font-semibold">
                      <span>Lesson</span>
                      <span className="text-xs text-muted-foreground">
                        {topicProgress?.lessonCompletedAt ? "Complete" : "Next"}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Learn the chapter with L2 and use it as you go.
                    </span>
                  </Choice>
                  {Array.from({ length: topic.practiceCount }, (_, index) => ({
                    id: `${topic.id}.practice-${index + 1}`,
                    index: index + 1,
                  })).map((slot, index) => {
                    const passed =
                      topicProgress?.passedPracticeSlotIds.includes(slot.id);
                    const available =
                      Boolean(topicProgress?.lessonCompletedAt) &&
                      (index === 0 ||
                        topicProgress?.passedPracticeSlotIds.includes(
                          `${topic.id}.practice-${index}`,
                        ));
                    return (
                      <Choice
                        key={slot.id}
                        selected={
                          selectedSlot === slot.id && slotId !== "lesson"
                        }
                        disabled={!available}
                        onClick={() => setSlotId(slot.id)}
                      >
                        <span className="flex justify-between text-sm font-semibold">
                          <span>Practice {slot.index}</span>
                          <span className="text-xs text-muted-foreground">
                            {passed ? "Passed" : available ? "Ready" : "Locked"}
                          </span>
                        </span>
                      </Choice>
                    );
                  })}
                </div>
                <SessionSetupActions
                  onBack={() => setStage("chapter")}
                  onContinue={() => setStage("review")}
                  continueDisabled={mode === "practice" && !selectedSlot}
                />
              </>
            )}
            {stage === "family" && (
              <>
                <SessionSetupHeading>Communication skills</SessionSetupHeading>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {COMMUNICATION_FAMILIES.map((item) => {
                    const Icon = communicationIcons[item.icon] ?? Target;
                    return (
                      <Choice
                        key={item.id}
                        selected={item.id === familyId}
                        onClick={() => {
                          setFamilyId(item.id);
                          setTargetId(item.targets[0].id);
                        }}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="size-4 text-muted-foreground" />
                          <span className="text-sm font-semibold">
                            {item.label}
                          </span>
                        </span>
                      </Choice>
                    );
                  })}
                </div>
                <SessionSetupActions
                  onBack={() => setStage("path")}
                  onContinue={() => setStage("target")}
                />
              </>
            )}
            {stage === "target" && (
              <>
                <SessionSetupHeading>
                  What do you want to practice?
                </SessionSetupHeading>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {family.targets.map((item) => (
                    <Choice
                      key={item.id}
                      selected={item.id === targetId}
                      onClick={() => setTargetId(item.id)}
                    >
                      <span className="block text-sm font-semibold">
                        {item.label}
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                        {item.outcome}
                      </span>
                    </Choice>
                  ))}
                </div>
                <SessionSetupActions
                  onBack={() => setStage("family")}
                  onContinue={() => setStage("support")}
                />
              </>
            )}
            {stage === "support" && (
              <>
                <SessionSetupHeading>How much support?</SessionSetupHeading>
                <div className="mt-6">
                  <SessionSetupSegmentedControl
                    layoutId="learn-with-l2-support"
                    options={supportOptions}
                    value={difficulty}
                    onChange={setDifficulty}
                  />
                </div>
                <SessionSetupActions
                  onBack={() => setStage("target")}
                  onContinue={() => setStage("review")}
                  continueLabel="Review"
                />
              </>
            )}
            {stage === "review" && (
              <>
                <SessionSetupHeading>
                  {path === "essentials" ? topic?.title : communication?.label}
                </SessionSetupHeading>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {path === "essentials"
                    ? topic?.outcome
                    : communication?.outcome}
                </p>
                <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-sm">
                  <dt className="text-muted-foreground">Language</dt>
                  <dd className="text-right font-medium">
                    {LANGUAGES[languageCode].label}
                  </dd>
                  <dt className="text-muted-foreground">Session</dt>
                  <dd className="text-right font-medium capitalize">
                    {slotId === "lesson" ? "Lesson" : mode}
                  </dd>
                  {path === "skills" && (
                    <>
                      <dt className="text-muted-foreground">Support</dt>
                      <dd className="text-right font-medium capitalize">
                        {difficulty}
                      </dd>
                    </>
                  )}
                </dl>
                {error && (
                  <p className="mt-5 text-sm text-destructive">{error}</p>
                )}
                <SessionSetupActions
                  onBack={() =>
                    setStage(path === "essentials" ? "session" : "support")
                  }
                  onContinue={() => void start()}
                  continueLabel={`Start ${slotId === "lesson" ? "lesson" : mode}`}
                />
              </>
            )}
          </SessionSetupStage>
        </AnimatePresence>
      )}
    </SessionSetupShell>
  );
}
