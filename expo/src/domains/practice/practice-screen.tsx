import { goBack, goToTab } from '@/shell/navigation';
import { useCallback, useEffect, useRef, useState } from "react";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useIsFocused, useLocalSearchParams, usePreventRemove, useRouter, type ErrorBoundaryProps } from "expo-router";
import { ActivityIndicator, Keyboard, Platform, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInRight, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { ChevronLeft, X } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { PRACTICE_MODES } from "@/domains/practice/config";
import { assessPracticeTerm, practiceTaskVariation, type PracticeTaskEvidence } from "@shared/practice/logic";
import { coachSurfaceScopeKey, type CoachSurfaceRef, type OmnipresentCoachPrompt } from "@/domains/coaching/surface";
import type { LanguageCode } from "@shared/learning-profile/languages";
import { createWideEvent } from "@shared/observability/wide-events";
import type { L2Expression } from "@shared/sensory/model";
import { Button, Card, HeaderButton, Label, Screen, useColors } from "@/components/ui";
import { CollectionPaper } from "@/components/collection-header";
import { Sheet } from "@/components/sheet";
import { motionTiming } from "@/theme/motion";
import { KeyboardAvoidingView } from "@/platform/keyboard/keyboard";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { resolveAdaptivePhrase } from "@/domains/learning-profile/adaptive-copy";
import { useL2 } from "@/shell/l2-provider";
import { CoachFace } from "@/domains/coaching/coach-face";
import { dismissCoachSurface, openCoachSurface, useCoachSurface, type SurfaceRequest } from "@/domains/coaching/surface-handoff";

import { PracticeSetup, type PracticeChoices } from "./practice-setup";
import { PracticeSummary } from "./practice-summary";
import { PracticeTaskView } from "./practice-task";
import {
  readPracticeCheckpoint, writePracticeCheckpoint,
  type PracticeCheckpoint, type SavedPractice,
} from "./practice-checkpoint";

type LaunchParams = { mode?: string; scope?: string; size?: string; activity?: string; terms?: string };
type StartOptions = PracticeChoices & { activityId?: Id<"masteryMissions">; termIds?: Id<"terms">[] };
type Run =
  | { phase: "choose"; message?: string; choices?: PracticeChoices }
  | { phase: "starting" }
  | { phase: "unavailable"; hasTerms: boolean }
  | (Extract<PracticeCheckpoint, { phase: "prepare" }> & { working: boolean; message?: string })
  | Exclude<PracticeCheckpoint, { phase: "prepare" }>;

const MODE_COACH_PROMPTS = [
  { label: "Which mode should I use?", message: "Which Practice mode should I choose right now?", quickAction: "practice_mode" },
] as const satisfies readonly OmnipresentCoachPrompt[];
const taskTiming = motionTiming("ui");
const enterTask = FadeInRight.withInitialValues({ opacity: 0, transform: [{ translateX: 16 }] })
  .duration(taskTiming.duration).easing(taskTiming.easing);
const fadeTask = FadeIn.duration(taskTiming.duration).easing(taskTiming.easing).reduceMotion(ReduceMotion.Never);

function launchKey(params: LaunchParams) {
  return JSON.stringify([params.mode, params.scope, params.size, params.activity, params.terms]);
}

export function PracticeErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen title="Practice">
      <Label>Couldn’t load Practice.</Label>
      <Button label="Retry" onPress={() => void retry()} />
    </Screen>
  );
}

export function PracticeScreen() {
  const params = useLocalSearchParams<LaunchParams>();
  const { learningProfileId, profile, loading } = useL2();
  const auth = useConvexAuth();
  if (loading || auth.isLoading) return <Screen title="Practice"><ActivityIndicator accessibilityLabel="Loading Practice" /></Screen>;
  if (!learningProfileId || !profile || !auth.isAuthenticated) {
    return <Screen title="Practice"><Label>Choose a Learning Profile to start Practice.</Label></Screen>;
  }
  return (
    <PracticeSession
      key={JSON.stringify([learningProfileId, launchKey(params)])}
      profileId={learningProfileId}
      language={profile.learningLanguage}
      proficiency={profile.proficiencyLevel}
      params={params}
    />
  );
}

function PracticeSession({ profileId, language, proficiency, params }: {
  profileId: Id<"learningProfiles">;
  language: LanguageCode;
  proficiency: number;
  params: LaunchParams;
}) {
  const router = useRouter();
  const { user } = useL2();
  const colors = useColors();
  const play = useInteractionSound();
  const reducedMotion = useReducedMotion();
  const focused = useIsFocused();
  const preferences = useQuery(api.domains.practice.interface.preferences, { learningProfileId: profileId });
  const [taskCoach, setTaskCoach] = useState<{ request: SurfaceRequest; expression: L2Expression } | null>(null);
  const taskStartedAt = useRef(0);
  const [freshSummary, setFreshSummary] = useState(false);
  const start = useMutation(api.domains.practice.interface.startSession);
  const openActivity = useMutation(api.domains.learning_plan.interface.openActivity);
  const record = useMutation(api.domains.practice.interface.recordResult);
  const generateTasks = useAction(api.domains.practice.actions_interface.generatePracticeTasks);
  const entry = launchKey(params);
  const mode = Object.values(PRACTICE_MODES).find((option) => option === params.mode);
  const termIds = [...new Set(params.terms?.split(",").map((id) => id.trim()).filter(Boolean))] as Id<"terms">[];
  const hasLaunch = Boolean(params.activity || termIds.length || mode || params.scope === "everyday_1000");
  const journey = useQuery(
    api.domains.vocabulary.everyday_journey.get,
    { learningProfileId: profileId },
  );
  const [run, setRun] = useState<Run>({ phase: "choose" });
  const [saved, setSaved] = useState(() => {
    const snapshot = readPracticeCheckpoint(profileId);
    return hasLaunch && snapshot?.run.phase === "summary" && snapshot.entry !== entry ? null : snapshot;
  });
  const [savingKind, setSavingKind] = useState<"answer" | "retry" | null>(null);
  const saving = savingKind !== null;
  const [savingError, setSavingError] = useState("");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const exitAction = useRef<(() => void) | null>(null);
  const afterExitSheet = useRef<(() => void) | null>(null);
  const allowRemove = useRef(false);
  const detached = useRef(false);
  const taskKey = run.phase === "active" ? run.tasks[run.index]?.id : undefined;
  useEffect(() => {
    if (!taskKey) return;
    taskStartedAt.current = Date.now();
  }, [taskKey]);
  const busy = useRef(false);
  const requestVersion = useRef(0);
  const activeProfile = useRef<Id<"learningProfiles"> | null>(null);
  const starting = useRef(false);
  const interruptedStart = useRef(false);
  useEffect(() => {
    if (!focused) return;
    activeProfile.current = profileId;
    detached.current = false;
    if (interruptedStart.current) {
      interruptedStart.current = false;
      setSaved(readPracticeCheckpoint(profileId));
      setRun({ phase: "choose" });
    }
    return () => {
      requestVersion.current += 1;
      activeProfile.current = null;
      detached.current = true;
      if (starting.current) {
        interruptedStart.current = true;
        starting.current = false;
        busy.current = false;
      }
    };
  }, [focused, profileId]);

  usePreventRemove(run.phase === "active", ({ repeat }) => {
    if (allowRemove.current) {
      allowRemove.current = false;
      repeat();
    } else if (!saving || !storageUnavailable) {
      exitAction.current = repeat;
      setConfirmExit(true);
    }
  });

  const isCurrentRequest = useCallback((version: number) =>
    version === requestVersion.current && activeProfile.current === profileId, [profileId]);

  const checkpoint = useCallback((next: PracticeCheckpoint | null) => {
    setStorageUnavailable(!writePracticeCheckpoint(profileId, next && { entry, run: next }));
  }, [entry, profileId]);

  const prepare = useCallback(async (session: PracticeCheckpoint["session"], version: number) => {
    checkpoint({ phase: "prepare", session });
    setRun({ phase: "prepare", session, working: true });
    try {
      const tasks = await generateTasks({ sessionId: session.id });
      if (!isCurrentRequest(version)) return;
      if (!tasks.length) throw new Error("Practice tasks were empty");
      const active = {
        phase: "active" as const, session, index: 0, results: [], evidence: {},
        tasks: tasks.map((task) => ({ ...task, term: { ...task.term, notes: undefined } })),
      };
      checkpoint(active);
      setRun(active);
    } catch (cause) {
      if (!isCurrentRequest(version)) return;
      setRun({ phase: "prepare", session, working: false, message: practiceError(cause, "Couldn’t prepare your tasks. Try again.") });
    }
  }, [checkpoint, generateTasks, isCurrentRequest]);

  function retryPreparation(session: PracticeCheckpoint["session"]) {
    if (busy.current || activeProfile.current !== profileId) return;
    const version = ++requestVersion.current;
    busy.current = starting.current = true;
    void prepare(session, version).finally(() => {
      if (isCurrentRequest(version)) busy.current = starting.current = false;
    });
  }

  const begin = useCallback(async (options: StartOptions) => {
    if (busy.current || activeProfile.current !== profileId) return;
    const version = ++requestVersion.current;
    busy.current = starting.current = true;
    setRun({ phase: "starting" });
    setSavingError("");
    try {
      const activity = options.activityId
        ? await openActivity({ learningProfileId: profileId, activityId: options.activityId })
        : null;
      if (!isCurrentRequest(version)) return;
      if (activity && activity.kind !== "practice") throw new ConvexError("This Learning Activity does not open Practice.");
      const selection = await start({
        learningProfileId: profileId,
        sessionSize: options.sessionSize,
        difficulty: options.difficulty,
        mode: activity?.mode ?? options.mode,
        scope: activity?.scope ?? options.scope,
        learningActivityId: options.activityId,
        termIds: options.termIds?.slice(0, options.sessionSize),
      });
      if (!isCurrentRequest(version)) return;
      if (!selection.sessionId) {
        setRun({ phase: "unavailable", hasTerms: selection.hasTerms });
        return;
      }
      setSaved(null);
      await prepare({ id: selection.sessionId, terms: selection.terms.map(({ _id, term }) => ({ _id, term })) }, version);
    } catch (cause) {
      if (!isCurrentRequest(version)) return;
      setRun({ phase: "choose", message: practiceError(cause, "Couldn’t start Practice. Try again."), choices: options });
    } finally {
      if (isCurrentRequest(version)) busy.current = starting.current = false;
    }
  }, [isCurrentRequest, openActivity, prepare, profileId, start]);

  function resume(snapshot: SavedPractice) {
    if (busy.current) return;
    setSaved(null);
    const previous = snapshot.run;
    if (previous.phase === "prepare") {
      retryPreparation(previous.session);
    } else {
      checkpoint(previous);
      setRun(previous);
    }
  }

  function reset({ leave = false, keepProgress = false } = {}) {
    requestVersion.current += 1;
    const navigate = exitAction.current;
    exitAction.current = null;
    setConfirmExit(false);
    setSavingError("");
    if (!keepProgress) checkpoint(null);
    if (leave) detached.current = true;
    if (leave && navigate) {
      navigate();
      return;
    }
    if (leave) {
      allowRemove.current = true;
      goToTab("/home");
      return;
    }
    allowRemove.current = hasLaunch;
    setRun({ phase: "choose" });
    if (hasLaunch) router.replace("/practice");
  }

  async function continueTask(taskEvidence: PracticeTaskEvidence) {
    if (run.phase !== "active" || busy.current) return;
    detached.current = false;
    const { session, tasks, index, results } = run;
    const task = tasks[index];
    const answer = run.pending ?? taskEvidence;
    if (!run.pending) {
      const event = createWideEvent("practice_task_complete")
        .set("practice.session_id", String(session.id))
        .set("practice.task_id", task.id)
        .set("practice.task_type", task.type)
        .set("practice.task_variation", practiceTaskVariation(task))
        .set("practice.task_success", answer.success)
        .set("practice.task_peeked", answer.peeked)
        .set("practice.task_options_used", answer.usedOptions === true)
        .set("practice.task_skipped", answer.skipped === true)
        .set("practice.task_mistakes", answer.mistakeCount ?? 0)
        .setTiming("task", taskStartedAt.current ? Date.now() - taskStartedAt.current : 0);
      if (user?._id) event.setUser(user._id);
      event.success().emit();
    }
    const evidence = { ...run.evidence, [task.id]: answer };
    const pending = { ...run, pending: answer, evidence };
    busy.current = true;
    setSavingKind(run.pending ? "retry" : "answer");
    setSavingError("");
    checkpoint(pending);
    setRun(pending);
    try {
      let nextResults = results;
      const hasAnotherTaskForTerm = tasks.slice(index + 1).some((item) => item.term.id === task.term.id);
      if (!hasAnotherTaskForTerm) {
        const assessment = assessPracticeTerm(tasks.filter(item => item.term.id === task.term.id), evidence);
        const term = session.terms.find((item) => String(item._id) === task.term.id);
        if (!term) throw new Error("Practice term is unavailable");
        const result = await record({
          sessionId: session.id,
          termId: term._id,
          ...assessment,
        });
        if (detached.current) return;
        nextResults = [...results.filter((item) => item.termId !== result.termId), result];
        if (index === tasks.length - 1) {
          if (!result.sessionCompleted) throw new Error("Practice session could not be completed");
          const summary = { phase: "summary" as const, session, results: nextResults };
          checkpoint(summary);
          setFreshSummary(true);
          setRun(summary);
          play(nextResults.some((item) => item.journeyCompleted) ? "hero.milestone" : "hero.complete");
          return;
        }
      }
      if (index === tasks.length - 1) throw new Error("Practice session could not be completed");
      const next = { ...run, index: index + 1, results: nextResults, evidence, pending: undefined };
      checkpoint(next);
      setRun(next);
    } catch (cause) {
      if (!detached.current) {
        play("notification.error");
        setSavingError(practiceError(cause, "Couldn’t save this result. Try again."));
      }
    } finally {
      busy.current = false;
      setSavingKind(null);
    }
  }

  if (run.phase === "starting" || (run.phase === "prepare" && run.working) ||
      (run.phase === "choose" && (preferences === undefined || journey === undefined))) {
    return <View style={styles.preparing}>
      <CollectionPaper glyphs={false} />
      <ActivityIndicator size="large" color={colors.accent} />
      <Label variant="muted" style={styles.progressText}>
        {resolveAdaptivePhrase("practice.preparingSession", language, proficiency).text}
      </Label>
    </View>;
  }
  if (run.phase === "prepare") {
    return (
      <Screen title="Practice">
        <Label color={colors.danger}>{run.message}</Label>
        <Button label="Retry preparation" onPress={() => retryPreparation(run.session)} />
        <Button label="Choose another session" variant="ghost" onPress={() => reset()} />
      </Screen>
    );
  }
  if (run.phase === "unavailable") {
    return (
      <Screen>
        <View style={styles.unavailable}>
          <Label variant="title" style={{ textAlign: "center" }}>
            {resolveAdaptivePhrase(run.hasTerms ? "practice.noTermsReady" : "practice.libraryEmpty", language, proficiency).text}
          </Label>
          <Label variant="muted" style={{ textAlign: "center" }}>{run.hasTerms
            ? "Your terms are still in their cooldown window. Try again later."
            : "Add some terms to your Library to start practicing."}</Label>
          {saved && <Button label={saved.run.phase === "summary" ? "View last Practice results" : "Resume Practice"} variant="secondary" onPress={() => resume(saved)} />}
          <Button label={run.hasTerms ? "Back to Home" : "Go to Library"} onPress={() => router.replace(run.hasTerms ? "/home" : "/library")} />
        </View>
      </Screen>
    );
  }
  if (run.phase === "active") {
    const currentTask = run.tasks[run.index];
    const coach = taskCoach?.request.surface.kind === "practice" &&
      taskCoach.request.surface.phase === "active" && taskCoach.request.surface.taskId === currentTask.id
      ? taskCoach : null;
    const closeExit = () => { exitAction.current = null; setConfirmExit(false); };
    const closeThen = (action: () => void) => { afterExitSheet.current = action; setConfirmExit(false); };
    return (
      <KeyboardAvoidingView style={styles.active} behavior={Platform.OS === "ios" ? "padding" : undefined} automaticOffset>
        <CollectionPaper glyphs={false} />
        <View style={styles.header}>
          <HeaderButton icon={X} label="Leave Practice" disabled={saving && storageUnavailable} onPress={() => { Keyboard.dismiss(); setConfirmExit(true); }} />
          <View accessibilityRole="progressbar" accessibilityLabel="Practice progress"
            aria-valuemin={0} aria-valuemax={run.tasks.length} aria-valuenow={run.index + 1} style={styles.progress}>
            <View style={[styles.track, { backgroundColor: colors.mutedSurface }]}>
              <ProgressFill color={colors.text} value={(run.index + 1) / run.tasks.length} />
            </View>
          </View>
          <Label variant="caption" style={[styles.progressText, styles.progressCount]}>{run.index + 1} / {run.tasks.length}</Label>
          <PracticeCoach scope={coachSurfaceScopeKey({ kind: "practice", phase: "active", practiceSessionId: run.session.id, taskId: currentTask.id })}
            expression={coach?.expression ?? "thinking"} disabled={saving || !coach || confirmExit || !!run.pending}
            onPress={() => { if (coach) openCoachSurface(profileId, coach.request); }} />
        </View>
        <View accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.taskHeading}>
          <Label>Task {run.index + 1} of {run.tasks.length}</Label>
        </View>
        <Animated.View key={currentTask.id} entering={reducedMotion ? fadeTask : enterTask} style={styles.task}>
          {run.pending && (savingKind !== "answer") ? (
            <Card>
              <Label variant="heading">{saving ? "Saving your result…" : "Finish saving your result"}</Label>
              {!!savingError && <Label color={colors.danger} accessibilityLiveRegion="polite">{savingError}</Label>}
              <Button label="Retry saving" disabled={saving} onPress={() => { if (run.pending) void continueTask(run.pending); }} />
            </Card>
          ) : (
            <PracticeTaskView task={currentTask} nextTask={run.tasks[run.index + 1]} language={language}
              sessionId={run.session.id} saving={saving} onCoachChange={setTaskCoach} onContinue={(answer) => void continueTask(answer)} />
          )}
          {storageUnavailable && <Label variant="muted">Practice can continue here. This device couldn’t save your place for later.</Label>}
        </Animated.View>
        <Sheet open={confirmExit} title="Leave this Practice Session?" onClose={closeExit} variant="adaptive"
          onClosed={() => {
            const action = afterExitSheet.current;
            afterExitSheet.current = null;
            action?.();
          }}>
          <Label variant="muted">Review outcomes already saved will stay in your Library.</Label>
          <Button label="Keep practicing" disabled={!confirmExit} onPress={closeExit} />
          {!storageUnavailable && <Button label="Leave and resume later" variant="secondary" disabled={!confirmExit} onPress={() => closeThen(() => reset({ leave: true, keepProgress: true }))} />}
          <Button label="End session" variant="ghost" disabled={saving || !confirmExit} onPress={() => closeThen(() => reset({ leave: true }))} />
        </Sheet>
      </KeyboardAvoidingView>
    );
  }
  if (run.phase === "summary") {
    const surface = { kind: "practice", phase: "summary", practiceSessionId: run.session.id } as const;
    return (
      <View style={styles.workspace}>
        <View style={[styles.setupBar, { justifyContent: "flex-end" }]}>
          <PracticeCoach expression="excited" scope={coachSurfaceScopeKey(surface)} onPress={() => openPracticeCoach(profileId, surface)} />
        </View>
        <PracticeSummary summary={run} animate={freshSummary} onRestart={() => reset()}
          onHome={() => goToTab("/home")} onLibrary={() => goToTab("/library")} />
      </View>
    );
  }

  const surface = { kind: "practice", phase: "setup" } as const;
  const size = params.size === "5" ? 5 : params.size === "10" ? 10 : params.size === "15" ? 15 : preferences?.sessionSize;
  if (!preferences || !size) return null;
  const everyday = params.scope === "everyday_1000";
  return (
    <View style={styles.workspace}>
      <CollectionPaper glyphs={false} />
      <View style={styles.setupBar}>
        <HeaderButton icon={ChevronLeft} label="Back" onPress={() => goBack("/explore")} />
        <PracticeCoach expression="neutral" scope={coachSurfaceScopeKey(surface)} onPress={() => openPracticeCoach(profileId, surface)} />
      </View>
      <PracticeSetup everydayEnabled={!!journey} termCount={termIds.length} activity={!!params.activity}
        initial={run.choices ?? { sessionSize: size, difficulty: preferences.difficulty, mode: mode ?? PRACTICE_MODES.SMART, scope: everyday ? "everyday_1000" : "all" }}
        resume={saved && saved.run.phase !== "summary" ? () => resume(saved) : undefined}
        onStart={options => void begin({
          ...options, activityId: params.activity as Id<"masteryMissions"> | undefined, termIds: termIds.length ? termIds : undefined,
        })}>
        {everyday && !journey && <Label variant="muted">Start Everyday 1000 in Practice first. You can review your Library here.</Label>}
        {saved?.run.phase === "summary" && <Button label="View last Practice results"
          variant="secondary" onPress={() => resume(saved)} />}
        {!!run.message && <Label color={colors.danger} accessibilityLiveRegion="polite">{run.message}</Label>}
      </PracticeSetup>
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 1 },
  setupBar: { paddingHorizontal: 16, paddingTop: 8, flexDirection: "row", justifyContent: "space-between" },
  active: { flex: 1, paddingHorizontal: 16 },
  preparing: { flex: 1, justifyContent: "center", alignItems: "center", gap: 16 },
  header: { width: "100%", maxWidth: 672, alignSelf: "center", flexDirection: "row", alignItems: "center",
    gap: 12, minHeight: 52, marginTop: 8 },
  progress: { flex: 1 },
  progressText: { fontSize: 13, lineHeight: 18, fontFamily: "Inter-SemiBold" },
  progressCount: { fontVariant: ["tabular-nums"], minWidth: 40, textAlign: "right" },
  track: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  task: { flex: 1, width: "100%", maxWidth: 656, alignSelf: "center", gap: 12 },
  taskHeading: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
  unavailable: { minHeight: 360, justifyContent: "center", alignItems: "center", gap: 16 },
});

/** The bar grows to each new task instead of jumping. */
function ProgressFill({ color, value }: { color: string; value: number }) {
  const width = useSharedValue(value);
  useEffect(() => {
    width.set(withTiming(value, { duration: 320, reduceMotion: ReduceMotion.System }));
  }, [value, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.get() * 100}%` }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, style]} />;
}

function practiceError(cause: unknown, fallback: string) {
  return cause instanceof ConvexError && typeof cause.data === "string" ? cause.data : fallback;
}

function openPracticeCoach(learningProfileId: Id<"learningProfiles">, surface: Extract<CoachSurfaceRef, { kind: "practice" }>) {
  openCoachSurface(learningProfileId, { surface, contextLabel: "Practice", prompts: MODE_COACH_PROMPTS });
}

function PracticeCoach({ expression, scope, onPress, disabled }: {
  expression: L2Expression; scope: string; onPress: () => void; disabled?: boolean;
}) {
  const focused = useIsFocused();
  const surface = useCoachSurface();
  const activeScope = surface?.request.surface.kind === "practice" ? coachSurfaceScopeKey(surface.request.surface) : undefined;
  const open = Boolean(surface?.open && activeScope === scope);
  useEffect(() => {
    if (focused && activeScope && activeScope !== scope) dismissCoachSurface(true);
  }, [activeScope, focused, scope]);
  return <HeaderButton label="Ask L2 about Practice" expanded={open} disabled={disabled}
    onPress={() => {
      if (open) dismissCoachSurface();
      else { Keyboard.dismiss(); onPress(); }
    }}>
    <CoachFace size={32} expression={expression} animated={false} />
  </HeaderButton>;
}
