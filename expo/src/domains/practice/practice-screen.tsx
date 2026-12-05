import { goBack, goToTab } from '@/shell/navigation';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useFocusEffect, useIsFocused, useLocalSearchParams, usePreventRemove, useRouter, type ErrorBoundaryProps } from "expo-router";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeIn, FadeInRight, ReduceMotion, useReducedMotion } from "react-native-reanimated";
import { ArrowLeft, ChevronLeft } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { FEATURES } from "@backend/platform/features";
import { PRACTICE_MODES, type PracticeMode, type PracticeScope } from "@/domains/practice/config";
import { practiceTaskVariation, type PracticeTaskEvidence } from "@backend/domains/practice/logic";
import { coachSurfaceScopeKey, type CoachSurfaceRef, type OmnipresentCoachPrompt } from "@backend/domains/coaching/presence/model";
import type { LanguageCode } from "@shared/learning-profile/languages";
import { createWideEvent } from "@shared/observability/wide-events";
import type { L2Expression } from "@shared/sensory/model";
import { localDateContext } from "@/platform/local-date";
import { Button, Card, HeaderButton, Label, Screen, useColors } from "@/components/ui";
import { CollectionPaper } from "@/components/collection-header";
import { Sheet } from "@/components/sheet";
import { motionTiming } from "@/theme/motion";
import { useInteractionSound } from "@/platform/audio/interaction-sound";
import { resolveAdaptivePhrase } from "@/domains/learning-profile/adaptive-copy";
import { useL2 } from "@/shell/l2-provider";
import { ContextualCompanionFace } from "@/domains/coaching/contextual-companion-face";
import { dismissCoachSurface, openCoachSurface, useCoachSurface, type SurfaceRequest } from "@/domains/coaching/surface-handoff";
import { CoachButton } from "@/domains/vocabulary/vocabulary-controls";
import { PracticeSetup } from "./practice-setup";
import { PracticeSummary } from "./practice-summary";
import { PracticeTaskView } from "./practice-task";
import {
  readPracticeCheckpoint, writePracticeCheckpoint,
  type PracticeCheckpoint, type SavedPractice,
} from "./practice-checkpoint";

type LaunchParams = { mode?: string; scope?: string; size?: string; activity?: string; terms?: string };
type StartOptions = { mode: PracticeMode; scope: PracticeScope; size: 5 | 10; activityId?: Id<"masteryMissions">; termIds?: Id<"terms">[] };
type Run =
  | { phase: "choose"; message?: string; retry?: StartOptions }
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
  const { width } = useWindowDimensions();
  const floatingCoach = FEATURES.OMNIPRESENT_COACH_AI_ENABLED && (width >= 640 || Platform.OS === "web");
  const [taskCoach, setTaskCoach] = useState<{ request: SurfaceRequest; expression: L2Expression } | null>(null);
  const taskStartedAt = useRef(0);
  const [freshSummary, setFreshSummary] = useState(false);
  const start = useMutation(api.domains.practice.interface.startSession);
  const openActivity = useMutation(api.domains.learning_plan.interface.openActivity);
  const record = useMutation(api.domains.practice.interface.recordResult);
  const generateTasks = useAction(api.domains.practice.actions_interface.generatePracticeTasks);
  const { localDate } = localDateContext();
  const entry = launchKey(params);
  const mode = Object.values(PRACTICE_MODES).find((option) => option === params.mode);
  const hasExplicitTerms = !!params.terms?.split(",").some((id) => id.trim());
  const hasLaunch = Boolean(params.activity || hasExplicitTerms || mode || params.scope === "everyday_1000");
  const [launchConfirmed, setLaunchConfirmed] = useState(false);
  const journey = useQuery(
    api.domains.vocabulary.everyday_journey.get,
    FEATURES.EVERYDAY_1000_ENABLED ? { learningProfileId: profileId, localDate } : "skip",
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
  const taskHeading = useRef<ComponentRef<typeof View>>(null);
  const taskKey = run.phase === "active" ? run.tasks[run.index]?.id : undefined;
  useEffect(() => {
    if (!taskKey) return;
    taskStartedAt.current = Date.now();
    if (Platform.OS !== "web") return;
    const timer = setTimeout(() => {
      if (document.activeElement === document.body && taskHeading.current instanceof HTMLElement) {
        taskHeading.current.focus({ preventScroll: true });
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [taskKey]);
  const busy = useRef(false);
  const autoStarted = useRef(false);
  const requestVersion = useRef(0);
  const activeProfile = useRef<Id<"learningProfiles"> | null>(null);
  const starting = useRef(false);
  const interruptedStart = useRef(false);
  useFocusEffect(useCallback(() => {
    activeProfile.current = profileId;
    detached.current = false;
    if (interruptedStart.current) {
      interruptedStart.current = false;
      setLaunchConfirmed(false);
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
  }, [profileId]));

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
        sessionSize: activity?.size ?? options.size,
        mode: activity?.mode ?? options.mode,
        scope: activity?.scope ?? options.scope,
        learningActivityId: options.activityId,
        termIds: options.termIds,
        ...localDateContext(),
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
      setRun({ phase: "choose", message: practiceError(cause, "Couldn’t start Practice. Try again."), retry: options });
    } finally {
      if (isCurrentRequest(version)) busy.current = starting.current = false;
    }
  }, [isCurrentRequest, openActivity, prepare, profileId, start]);

  function resume(snapshot: SavedPractice) {
    if (busy.current) return;
    autoStarted.current = true;
    setSaved(null);
    const previous = snapshot.run;
    if (previous.phase === "prepare") {
      retryPreparation(previous.session);
    } else {
      checkpoint(previous);
      setRun(previous);
    }
  }

  useEffect(() => {
    if (autoStarted.current || !hasLaunch || (saved && !launchConfirmed) || activeProfile.current !== profileId) return;
    const launchSize = params.size === "5" ? 5 : 10;
    const termIds = [...new Set(params.terms?.split(",").map((id) => id.trim()).filter(Boolean))] as Id<"terms">[];
    if (termIds.length) {
      autoStarted.current = true;
      void begin({ mode: PRACTICE_MODES.SMART, scope: "all", size: 5, termIds });
    } else if (params.scope === "everyday_1000") {
      if (FEATURES.EVERYDAY_1000_ENABLED && journey === undefined) return;
      autoStarted.current = true;
      if (!journey) {
        setRun({ phase: "choose", message: "Start Everyday 1000 in Practice first." });
        return;
      }
      void begin({ mode: mode ?? PRACTICE_MODES.SMART, scope: "everyday_1000", size: launchSize });
    } else if (mode || params.activity) {
      autoStarted.current = true;
      void begin({
        mode: mode ?? PRACTICE_MODES.SMART,
        scope: "all",
        size: launchSize,
        activityId: params.activity as Id<"masteryMissions"> | undefined,
      });
    }
  }, [begin, hasLaunch, journey, launchConfirmed, mode, params.activity, params.scope, params.size, params.terms, profileId, saved]);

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
        const assessed = tasks
          .filter((item) => item.term.id === task.term.id)
          .map((item) => evidence[item.id])
          .filter((item) => item && !item.skipped);
        const clean = assessed.length > 0 && assessed.every((item) => item.success && !item.peeked);
        const term = session.terms.find((item) => String(item._id) === task.term.id);
        if (!term) throw new Error("Practice term is unavailable");
        const result = await record({
          sessionId: session.id,
          termId: term._id,
          outcome: clean ? "promote" : "review",
          needsReview: !clean,
        });
        // The pending checkpoint stays available when the learner leaves
        // while offline. Convex can replay a result it already committed.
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

  // An explicit launch must resolve any saved work before starting its requested activity.
  if (saved && hasLaunch && !launchConfirmed && run.phase === "choose") {
    const summary = saved.run.phase === "summary";
    return (
      <Screen title="Practice">
        <Card>
          <Label variant="heading">{summary ? "Your last Practice results" : "Resume your Practice Session?"}</Label>
          <Label variant="muted">{summary ? "Open your completed session to see the results." : "Continue from where you stopped on this device."}</Label>
          <Button label={summary ? "View results" : "Resume Practice"} onPress={() => resume(saved)} />
          <Button label={hasLaunch && saved.entry !== entry ? "Start requested session" : "Choose a new session"} variant="ghost" onPress={() => {
            if (saved.entry !== entry) {
              autoStarted.current = false;
              setLaunchConfirmed(true);
            }
            else {
              autoStarted.current = true;
              setSaved(null);
              router.replace("/practice");
            }
          }} />
        </Card>
      </Screen>
    );
  }

  if (run.phase === "starting" || (run.phase === "prepare" && run.working) ||
      (run.phase === "choose" && params.scope === "everyday_1000" && FEATURES.EVERYDAY_1000_ENABLED && journey === undefined)) {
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
          {saved && <Button label="Resume Practice" variant="secondary" onPress={() => resume(saved)} />}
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
      <View style={styles.active}>
        <CollectionPaper glyphs={false} />
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Home" hitSlop={4} disabled={saving && storageUnavailable}
            onPress={() => setConfirmExit(true)} style={(state) => [styles.back, {
              backgroundColor: state.pressed || ('hovered' in state && state.hovered) ? colors.mutedSurface : 'transparent',
              opacity: saving && storageUnavailable ? .45 : 1,
            }]}>
            <ArrowLeft size={16} color={colors.text} />
          </Pressable>
          <View accessibilityRole="progressbar" accessibilityLabel="Practice progress"
            aria-valuemin={0} aria-valuemax={run.tasks.length} aria-valuenow={run.index + 1} style={styles.progress}>
            <View style={styles.progressLabel}>
              <Label variant="caption" style={styles.progressText}>Progress</Label>
              <Label variant="caption" style={[styles.progressText, styles.progressCount]}>{run.index + 1} / {run.tasks.length}</Label>
            </View>
            <View style={[styles.track, { backgroundColor: colors.accent + "33" }]}>
              <View style={{ height: 6, backgroundColor: colors.accent, width: `${(run.index + 1) * 100 / run.tasks.length}%` }} />
            </View>
          </View>
        </View>
        <ScrollView key={currentTask.id} style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"} contentContainerStyle={styles.effort}>
          <View ref={taskHeading} tabIndex={-1} accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.taskHeading}>
            <Label>Task {run.index + 1} of {run.tasks.length}</Label>
          </View>
          <Animated.View entering={reducedMotion ? fadeTask : enterTask} style={styles.task}>
            {run.pending && (savingKind !== "answer") ? (
              <Card>
                <Label variant="heading">{saving ? "Saving your result…" : "Finish saving your result"}</Label>
                {!!savingError && <Label color={colors.danger} accessibilityLiveRegion="polite">{savingError}</Label>}
                <Button label="Retry saving" disabled={saving} onPress={() => { if (run.pending) void continueTask(run.pending); }} />
              </Card>
            ) : (
              <PracticeTaskView task={currentTask} nextTask={run.tasks[run.index + 1]} language={language} learningProfileId={profileId}
                sessionId={run.session.id} saving={saving} onCoachChange={floatingCoach ? setTaskCoach : undefined} onContinue={(answer) => void continueTask(answer)} />
            )}
            {storageUnavailable && <Label variant="muted">Practice can continue here. This device couldn’t save your place for later.</Label>}
          </Animated.View>
        </ScrollView>
        {floatingCoach && !confirmExit && !run.pending && <PracticeCompanion expression={coach?.expression ?? "thinking"} disabled={saving || !coach}
          scope={coachSurfaceScopeKey({ kind: "practice", phase: "active", practiceSessionId: run.session.id, taskId: currentTask.id })}
          onPress={() => {
            if (coach) openCoachSurface(profileId, coach.request);
          }} />}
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
      </View>
    );
  }
  if (run.phase === "summary") {
    const surface = { kind: "practice", phase: "summary", practiceSessionId: run.session.id } as const;
    return (
      <View style={styles.workspace}>
        <PracticeSummary summary={run} animate={freshSummary} onRestart={() => reset()}
          onHome={() => goToTab("/home")} onLibrary={() => goToTab("/library")}>
          {!floatingCoach && <PracticeCoach learningProfileId={profileId} surface={surface} />}
        </PracticeSummary>
        {floatingCoach && <PracticeCompanion expression="excited" scope={coachSurfaceScopeKey(surface)} onPress={() => openPracticeCoach(profileId, surface)} />}
      </View>
    );
  }

  const surface = { kind: "practice", phase: "setup" } as const;
  const retry = run.retry;
  return (
    <View style={styles.workspace}>
      <PracticeSetup everydayEnabled={!!journey} subtitle={resolveAdaptivePhrase("practice.chooseReviewStyle", language, proficiency).text}
        onStart={(options) => void begin(options)}
        // Practice takes the whole window, so it carries its own way back.
        header={<View style={styles.setupBar}><HeaderButton icon={ChevronLeft} label="Back" onPress={() => goBack('/explore')} /></View>}>
        {saved && <Button label={saved.run.phase === 'summary' ? 'View last Practice results' : 'Resume Practice'}
          variant="secondary" onPress={() => resume(saved)} />}
        {!!run.message && <Label color={colors.danger} accessibilityLiveRegion="polite">{run.message}</Label>}
        {retry && <Button label="Retry session" onPress={() => void begin(retry)} />}
        {!floatingCoach && <PracticeCoach learningProfileId={profileId} surface={surface} />}
      </PracticeSetup>
      {floatingCoach && <PracticeCompanion expression="neutral" scope={coachSurfaceScopeKey(surface)} onPress={() => openPracticeCoach(profileId, surface)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  workspace: { flex: 1 },
  setupBar: { paddingHorizontal: 16, paddingTop: 8 },
  active: { flex: 1, paddingHorizontal: 16 },
  preparing: { flex: 1, justifyContent: "center", alignItems: "center", gap: 16 },
  header: { width: "100%", maxWidth: 672, alignSelf: "center", flexDirection: "row", alignItems: "center",
    gap: 16, paddingHorizontal: 8, minHeight: 60, marginTop: 16 },
  back: { width: 36, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  progress: { flex: 1, gap: 4 },
  progressLabel: { flexDirection: "row", justifyContent: "space-between" },
  progressText: { fontSize: 12, lineHeight: 16, fontFamily: "Inter-Medium" },
  progressCount: { fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  effort: { flexGrow: 1, paddingHorizontal: 8, paddingVertical: 24, justifyContent: "center" },
  task: { width: "100%", maxWidth: 656, alignSelf: "center", gap: 12 },
  taskHeading: { position: "absolute", width: 1, height: 1, overflow: "hidden" },
  unavailable: { minHeight: 360, justifyContent: "center", alignItems: "center", gap: 16 },
});

function practiceError(cause: unknown, fallback: string) {
  return cause instanceof ConvexError && typeof cause.data === "string" ? cause.data : fallback;
}

function PracticeCoach({ learningProfileId, surface }: {
  learningProfileId: Id<"learningProfiles">;
  surface: Extract<CoachSurfaceRef, { kind: "practice" }>;
}) {
  if (!FEATURES.OMNIPRESENT_COACH_AI_ENABLED) return null;
  return <CoachButton learningProfileId={learningProfileId} surface={surface} contextLabel="Practice" prompts={MODE_COACH_PROMPTS} />;
}

function openPracticeCoach(learningProfileId: Id<"learningProfiles">, surface: Extract<CoachSurfaceRef, { kind: "practice" }>) {
  openCoachSurface(learningProfileId, { surface, contextLabel: "Practice", prompts: MODE_COACH_PROMPTS });
}

function PracticeCompanion({ expression, scope, onPress, disabled }: {
  expression: L2Expression; scope: string; onPress: () => void; disabled?: boolean;
}) {
  const focused = useIsFocused();
  const surface = useCoachSurface();
  const activeScope = surface?.request.surface.kind === "practice" ? coachSurfaceScopeKey(surface.request.surface) : undefined;
  const open = Boolean(surface?.open && activeScope === scope);
  useEffect(() => {
    if (focused && activeScope && activeScope !== scope) dismissCoachSurface(true);
  }, [activeScope, focused, scope]);
  return <ContextualCompanionFace label="Ask L2 about Practice" expression={expression} open={open}
    disabled={disabled} onPress={onPress} onClose={() => { if (open) dismissCoachSurface(); }} />;
}
