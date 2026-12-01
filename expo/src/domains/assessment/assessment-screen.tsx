import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useIsFocused, useLocalSearchParams, usePreventRemove, useRouter, type ErrorBoundaryProps } from "expo-router";
import { useAction, useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Clock3, Headphones, Pause, X } from "lucide-react-native";
import { api } from "@backend/_generated/api";
import type { Id } from "@backend/_generated/dataModel";
import { EXAM_SECTIONS, type ExamResponse } from "@l2/domains/assessment/model";
import { proficiencyDefinition } from "@l2/domains/learning-profile/proficiency";
import { FEATURES } from "@l2/constants/features";
import { Button, Label, Screen, Waiting, useColors } from "@/components/ui";
import { Sheet } from "@/components/sheet";
import { useL2 } from "@/shell/l2-provider";
import { adjacentQuestion, displayTime, examinationError, isTaskAnswered, questionCount, sectionIcons, sectionLabel } from "./examination-model";
import { ExaminationReport } from "./examination-report";
import { ExaminationTask } from "./examination-task";
import { useExaminationAnswers } from "./use-examination-answers";
import { useExaminationClock } from "./use-examination-clock";

const title = "Italian level check";

export function AssessmentErrorBoundary({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  return (
    <Screen title={title}>
      <Label variant="muted">Could not load this Examination. Please try again.</Label>
      <Button label="Try again" onPress={() => void retry()} />
      <Button label="Back to Home" variant="secondary" onPress={() => router.replace("/home")} />
    </Screen>
  );
}

export function AssessmentScreen() {
  const { id, begin } = useLocalSearchParams<{ id?: string; begin?: string }>();
  const { loading, profile, learningProfileId } = useL2();
  const router = useRouter();
  if (loading) return <Screen title={title}><ActivityIndicator /></Screen>;
  if (!FEATURES.ITALIAN_EXAMINATIONS_ENABLED || !learningProfileId || profile?.learningLanguage !== "it") {
    return (
      <Screen title={title}>
        <Label variant="muted">Available for your Italian Learning Profile.</Label>
        <Button label="Back to Home" variant="secondary" onPress={() => router.replace("/home")} />
      </Screen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {id
        ? <ExaminationWorkspace key={id} examinationId={id as Id<"examinations">} />
        : <ExaminationSetup key={learningProfileId} learningProfileId={learningProfileId} autoStart={begin === "1"} />}
    </>
  );
}

type Confirmation = { title: string; body: string; label: string; cancelLabel?: string; action: () => void };

function Confirm({ confirmation, close }: { confirmation: Confirmation | null; close: () => void }) {
  const [last, setLast] = useState<Confirmation | null>(null);
  const afterClose = useRef<(() => void) | null>(null);
  if (confirmation && confirmation !== last) setLast(confirmation);
  const content = confirmation ?? last;
  return (
    <Sheet open={!!confirmation} title={content?.title ?? "Examination"} onClose={close} variant="dialog" maxWidth={448}
      onClosed={() => {
        const action = afterClose.current;
        afterClose.current = null;
        action?.();
      }}>
      {content && <>
        <Label variant="muted">{content.body}</Label>
        <View style={setupStyles.confirmActions}>
          <Button label={content.cancelLabel ?? "Cancel"} variant="secondary" disabled={!confirmation} onPress={close} />
          <Button label={content.label} disabled={!confirmation} onPress={() => { afterClose.current = content.action; close(); }} />
        </View>
      </>}
    </Sheet>
  );
}

function ExaminationSetup({ learningProfileId, autoStart }: {
  learningProfileId: Id<"learningProfiles">; autoStart: boolean;
}) {
  const colors = useColors();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const availability = useQuery(api.domains.assessment.interface.availability, { learningProfileId });
  const start = useAction(api.domains.assessment.actions_interface.startExamination);
  const abandon = useMutation(api.domains.assessment.interface.abandon);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const history = usePaginatedQuery(api.domains.assessment.interface.history, showHistory ? { learningProfileId } : "skip", { initialNumItems: 5 });
  const { profile } = useL2();
  const [now, setNow] = useState(Date.now);
  const nextAvailableAt = availability?.nextAvailableAt ?? 0;
  const canStart = !!availability && (availability.canStart || !availability.activeExaminationId && now >= nextAvailableAt);
  useEffect(() => {
    const delay = nextAvailableAt - Date.now();
    if (delay <= 0) return;
    const timer = setTimeout(() => setNow(Date.now()), delay + 100);
    return () => clearTimeout(timer);
  }, [nextAvailableAt]);
  const pending = useRef(false);
  const autoStarted = useRef(false);
  const activeId = availability?.activeExaminationId;
  const [sheetOpen, setSheetOpen] = useState(true);
  const afterClose = useRef<(() => void) | null>(null);

  function closeThen(action: () => void) {
    if (afterClose.current) return;
    afterClose.current = action;
    setSheetOpen(false);
  }

  function open(id: Id<"examinations">) {
    closeThen(() => router.setParams({ id, begin: "" }));
  }

  async function begin(restart?: Id<"examinations">) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (restart) await abandon({ examinationId: restart });
      const id = await start({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" });
      open(id);
    } catch (error) {
      setError(examinationError(error, "Could not start your Examination. Try again."));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!autoStart || !availability || autoStarted.current) return;
    autoStarted.current = true;
    if (activeId || canStart) {
      if (activeId) open(activeId);
      else void begin();
    }
  // Start once on entry, after availability has resolved.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, availability, activeId, canStart]);

  const current = proficiencyDefinition(availability?.currentLevel ?? profile?.proficiencyLevel ?? 1);
  const activeLabel = availability?.status === "active" ? "Resume examination" : "View examination";
  const HistoryIcon = showHistory ? ChevronDown : ChevronRight;
  const startDisabled = !sheetOpen || busy || (!activeId && !canStart);
  const close = () => closeThen(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  });
  return (
    <>
      <Sheet open={sheetOpen} title="Check your Italian" onClose={close} variant="dialog" maxWidth={448}
      onClosed={() => {
        const action = afterClose.current;
        afterClose.current = null;
        action?.();
      }}
      dismissible={sheetOpen && !busy}
      bodyStyle={setupStyles.body}
      heading={<View style={[setupStyles.heading, width < 640 && setupStyles.headingCompact]}>
        <Label variant="title" style={[setupStyles.title, width < 640 && setupStyles.center]}>Check your Italian</Label>
        <Label variant="muted" style={width < 640 && setupStyles.center}>Find your level and what to work on next.</Label>
      </View>}>
        <View style={setupStyles.metadata}>
          <View style={setupStyles.metaItem}><Clock3 size={16} color={colors.muted} /><Label variant="muted">20–25 minutes</Label></View>
          <View style={setupStyles.metaItem}><Headphones size={16} color={colors.muted} /><Label variant="muted">Sound and microphone</Label></View>
        </View>
        <View style={[setupStyles.skills, { borderColor: colors.border }]}>
          {EXAM_SECTIONS.map(section => {
            const Icon = sectionIcons[section.id];
            return <View key={section.id} accessibilityLabel={`${sectionLabel(section.id)}. ${section.description}`} style={setupStyles.skill}>
              <Icon size={20} color={colors.muted} />
              <Label variant="caption" style={setupStyles.skillName}>{sectionLabel(section.id)}</Label>
            </View>;
          })}
        </View>
        <View style={setupStyles.level}>
          <Label variant="muted">Current level</Label><Label style={setupStyles.detail}>{current.band} · {current.title}</Label>
        </View>
        {availability && !activeId && !canStart && <Label variant="muted">Next check: {
          new Date(nextAvailableAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</Label>}
        {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
        <Pressable accessibilityRole="button" accessibilityState={{ busy: busy || !availability, disabled: startDisabled }}
          disabled={startDisabled} onPress={() => activeId ? open(activeId) : void begin()}
          style={({ pressed }) => [setupStyles.begin, { backgroundColor: colors.accent,
            opacity: startDisabled ? 0.55 : pressed ? 0.78 : 1 }]}>
          {(busy || !availability) && <ActivityIndicator size="small" color={colors.onAccent} />}
          <Label color={colors.onAccent} style={setupStyles.detail}>{busy ? "Preparing…" : activeId ? activeLabel : "Begin examination"}</Label>
          <ArrowRight size={16} color={colors.onAccent} />
        </Pressable>
        {activeId && availability?.status === "active" && (
          <Button label="Start over" variant="ghost" disabled={!sheetOpen || busy} onPress={() => setConfirmation({
            title: "Start a new examination?", body: "Your current attempt will be closed.",
            label: "Start over", cancelLabel: "Keep working", action: () => void begin(activeId),
          })} />
        )}
        <Label variant="caption" style={[setupStyles.center, setupStyles.saveNote]}>Saved automatically · one check every 7 days</Label>
        <View style={{ borderTopWidth: 1, borderColor: colors.border, gap: 4 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showHistory }} onPress={() => setShowHistory(!showHistory)}
            style={setupStyles.history}>
            <HistoryIcon size={16} color={colors.muted} /><Label style={setupStyles.detail}>Past checks</Label>
          </Pressable>
          {showHistory && <>
            {history.results.map((item) => (
              <Pressable key={item.id} accessibilityRole="button" disabled={!sheetOpen || busy} onPress={() => open(item.id)}
                style={[setupStyles.historyRow, { borderColor: colors.border }]}>
                <Label style={setupStyles.detail}>{new Date(item.completedAt).toLocaleDateString()} · {proficiencyDefinition(item.startingLevel).band}
                  {!item.complete && <Label variant="caption">  Partial</Label>}
                </Label>
                <Label style={setupStyles.historyScore}>{item.complete ? `${item.score ?? "—"}/100` : "—"}</Label>
              </Pressable>
            ))}
            {history.status === "Exhausted" && history.results.length === 0 && <Label variant="caption">No checks yet.</Label>}
            {(history.status === "CanLoadMore" || history.status === "LoadingMore") &&
              <Button label="More checks" variant="ghost" disabled={history.status === "LoadingMore"} onPress={() => history.loadMore(5)} />}
            {history.status === "LoadingFirstPage" && <Label variant="caption">Loading…</Label>}
          </>}
        </View>
      </Sheet>
      <Confirm confirmation={confirmation} close={() => setConfirmation(null)} />
    </>
  );
}

const setupStyles = StyleSheet.create({
  heading: { gap: 8, marginLeft: 8, paddingTop: 18 },
  headingCompact: { alignItems: "center", marginLeft: 0, paddingLeft: 34 },
  body: { gap: 16, paddingHorizontal: 24, paddingBottom: 24 },
  title: { fontSize: 24, lineHeight: 32 },
  detail: { fontSize: 14, lineHeight: 20, fontFamily: "Inter-SemiBold", flexShrink: 1 },
  center: { textAlign: "center" },
  saveNote: { fontSize: 12, lineHeight: 16 },
  metadata: { flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 6 },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 7 },
  skills: { flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 16, gap: 4, marginVertical: 8 },
  skill: { flex: 1, alignItems: "center", gap: 7 },
  skillName: { fontSize: 11, textAlign: "center" },
  level: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  begin: { flexDirection: "row", minHeight: 44, alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 10, marginTop: 8 },
  history: { flexDirection: "row", alignItems: "center", minHeight: 32, paddingTop: 8, gap: 6 },
  historyRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8,
    minHeight: 44, borderBottomWidth: 1, paddingVertical: 7 },
  historyScore: { fontSize: 14, fontVariant: ["tabular-nums"] },
  confirmActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
});

function ExaminationWorkspace({ examinationId }: { examinationId: Id<"examinations"> }) {
  const router = useRouter();
  const focused = useIsFocused();
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const questionHeading = useRef<ComponentRef<typeof View>>(null);
  const position = useRef<string | null>(null);
  const colors = useColors();
  const data = useQuery(api.domains.assessment.interface.get, { examinationId });
  const move = useMutation(api.domains.assessment.interface.move);
  const submit = useMutation(api.domains.assessment.interface.submit);
  const chooseLower = useMutation(api.domains.assessment.interface.chooseLower);
  const listeningAudio = useAction(api.domains.assessment.actions_interface.listeningAudio);
  const answers = useExaminationAnswers(examinationId);
  const [paused, setPaused] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const pending = useRef(false);
  const confirmedLeaving = useRef(false);
  const elapsed = useExaminationClock(examinationId, focused && data?.status === "active" && !paused && !exiting);
  const locked = busy || audioBusy;
  const setup = () => router.setParams({ id: "", begin: "" });
  const home = () => router.replace("/home");
  const activePosition = data?.status === "active" ? `${data.taskIndex}:${data.questionIndex}` : null;
  useEffect(() => {
    if (!focused || !activePosition || paused) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (position.current !== activePosition && Platform.OS === "web" && questionHeading.current instanceof HTMLElement) {
      questionHeading.current.focus({ preventScroll: true });
    }
    position.current = activePosition;
  }, [activePosition, focused, paused]);

  async function act(operation: () => void | Promise<unknown>, fallback: string) {
    if (pending.current || audioBusy) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await answers.flush();
      await operation();
    } catch (error) {
      setError(examinationError(error, fallback));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function confirmExit(action: () => void) {
    if (locked) return;
    setConfirmation({
      title: "Leave this examination?", body: "Your answers are saved. You can resume later.",
      label: "Leave examination", cancelLabel: "Keep working", action: () => void act(() => {
        confirmedLeaving.current = true;
        setExiting(true);
        action();
      }, "Could not save your answers before leaving. Try again."),
    });
  }

  usePreventRemove(data?.status === "active" && !exiting, ({ repeat }) => {
    if (confirmedLeaving.current) repeat();
    else confirmExit(repeat);
  });

  const titleBar = (active = false) => (
    <View style={[(!active || paused) && workspaceStyles.chrome, { paddingTop: top, borderColor: colors.border, backgroundColor: colors.background }]}>
      <View style={[workspaceStyles.header, width >= 640 && workspaceStyles.headerWide]}>
        <Label variant="caption" color={colors.text} style={workspaceStyles.title}>{title}</Label>
        {active && width >= 640 && <Label variant="caption" accessibilityLabel={`Time on task ${displayTime(elapsed)}`}
          style={[workspaceStyles.caption, workspaceStyles.time]}>{displayTime(elapsed)}</Label>}
        {active && <Pressable accessibilityRole="button" accessibilityLabel="Pause examination" disabled={locked} hitSlop={4}
          onPress={() => void act(() => setPaused(true), "Could not save your answers. Try again.")}
          style={(state) => [workspaceStyles.headerAction, { backgroundColor: state.pressed || ('hovered' in state && state.hovered) ? colors.mutedSurface : "transparent", opacity: locked ? .5 : 1 }]}>
          <Pause size={16} color={colors.text} />
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Close examination" disabled={locked} hitSlop={4}
          onPress={() => active ? confirmExit(home) : home()}
          style={(state) => [workspaceStyles.headerAction, { backgroundColor: state.pressed || ('hovered' in state && state.hovered) ? colors.mutedSurface : "transparent", opacity: locked ? .5 : 1 }]}>
          <X size={20} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );

  if (!data) return <View style={{ flex: 1 }}>{titleBar()}<Waiting label="Loading your examination…" /></View>;
  if (data.status === "completed" && data.report) {
    return <View style={{ flex: 1 }}>{titleBar()}<ExaminationReport
      report={data.report} application={data.application} tasks={data.tasks} responses={data.responses}
      busy={busy} error={error} onDone={home}
      onChooseLower={(accept) => void act(() => chooseLower({ examinationId, accept }), "Could not save your decision. Try again.")}
    /></View>;
  }
  if (data.status !== "active") {
    const reviewing = data.status === "reviewing";
    return (
      <View style={{ flex: 1 }}>
        {titleBar()}
        {reviewing ? <Waiting label="Reviewing your answers…" /> : (
          <Screen>
            <View style={workspaceStyles.centered}>
              {data.status === "review_failed" ? <>
                <Label variant="muted">{data.error ?? "Review interrupted."}</Label>
                <Button label={busy ? "Resubmitting…" : "Retry review"} disabled={busy}
                  onPress={() => void act(() => submit({ examinationId }), "Could not resubmit your answers. Try again.")} />
              </> : <>
                <Label variant="heading">This examination is closed</Label>
                <Button label="Check my level" onPress={setup} />
              </>}
              {error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{error}</Label> : null}
            </View>
          </Screen>
        )}
      </View>
    );
  }

  const { tasks, taskIndex, questionIndex } = data;
  const task = tasks[taskIndex];
  if (!task) return <Screen title="Examination unavailable"><Button label="Back to setup" onPress={setup} /></Screen>;
  const total = tasks.reduce((sum, task) => sum + questionCount(task), 0);
  const current = tasks.slice(0, taskIndex).reduce((sum, task) => sum + questionCount(task), questionIndex + 1);
  const saved = Object.fromEntries(data.responses.map((answer) => [answer.taskId, answer]));
  const response: ExamResponse = {
    ...(answers.drafts[task.id] ?? saved[task.id] ?? { taskId: task.id, choices: [], text: "" }),
    playbackCount: saved[task.id]?.playbackCount,
  };
  const remaining = tasks.filter((task) => !isTaskAnswered(task, answers.drafts[task.id] ?? saved[task.id])).length;

  function navigate(position: { taskIndex: number; questionIndex: number }) {
    if (position.taskIndex !== taskIndex || position.questionIndex !== questionIndex) {
      void act(() => move({ examinationId, ...position }), "Could not save your position. Try again.");
    }
  }
  function confirmSubmit() {
    setConfirmation({
      title: "Submit your examination?",
      body: remaining
        ? `${remaining} ${remaining === 1 ? "task is" : "tasks are"} incomplete. A partial report won’t change your level or progress. Your next check will be in 7 days.`
        : "Your result updates your level and progress, with any decrease capped at 5 points. Your next check will be in 7 days.",
      label: "Submit", cancelLabel: "Review answers",
      action: () => void act(() => submit({ examinationId }), "Could not submit your Examination. Try again."),
    });
  }
  const previous = adjacentQuestion(tasks, data, -1);
  const next = adjacentQuestion(tasks, data, 1);
  const saveLabel = { idle: "Saved", pending: "Unsaved changes", saving: "Saving…", saved: "Saved", failed: "Save failed" }[answers.status];
  const wide = width >= 640;
  const web = Platform.OS === "web";
  const footer = !paused && <View style={[workspaceStyles.footer, web && stickyFooter,
    { borderColor: colors.border, backgroundColor: colors.background }]}>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !previous || locked }} disabled={!previous || locked}
      onPress={() => { if (previous) navigate(previous); }}
      style={[workspaceStyles.footerButton, { opacity: !previous || locked ? 0.4 : 1 }]}>
      <ArrowLeft size={16} color={colors.text} /><Label color={colors.text} style={workspaceStyles.footerLabel}>Previous</Label>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: locked }} disabled={locked}
      onPress={() => next ? navigate(next) : confirmSubmit()}
      style={[workspaceStyles.footerButton, { backgroundColor: colors.accent, opacity: locked ? 0.4 : 1 }]}>
      <Label color={colors.onAccent} style={workspaceStyles.footerLabel}>{next ? "Continue" : "Finish examination"}</Label>
      {next && <ArrowRight size={16} color={colors.onAccent} />}
    </Pressable>
  </View>;

  return (
    <View style={[workspaceStyles.frame, { backgroundColor: colors.background }]}>
      {titleBar(true)}
      {!paused && (
        <View style={[workspaceStyles.chrome, { borderColor: colors.border }]}>
          <View style={[workspaceStyles.sections, wide && workspaceStyles.sectionsWide]}
            accessibilityRole="navigation" accessibilityLabel="Examination sections">
            {EXAM_SECTIONS.map((section) => {
              const index = tasks.findIndex((task) => task.section === section.id);
              if (index < 0) return null;
              const active = task.section === section.id;
              const Icon = sectionIcons[section.id];
              const ink = active ? colors.accent : colors.muted;
              return (
                <Pressable key={section.id} accessibilityRole="button" aria-current={active ? "step" : undefined}
                  accessibilityState={{ disabled: locked }}
                  disabled={locked} onPress={() => navigate({ taskIndex: index, questionIndex: 0 })}
                  style={[workspaceStyles.section, wide && workspaceStyles.sectionWide,
                    { borderColor: active ? colors.accent : "transparent" }]}>
                  <Icon size={16} color={ink} />
                  <Label variant="caption" color={ink} style={{ fontSize: wide ? 12 : 11, lineHeight: 16 }}>{sectionLabel(section.id)}</Label>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={Platform.OS === "ios"} contentContainerStyle={[workspaceStyles.content, wide && workspaceStyles.contentWide]}>
        {error || answers.error ? <Label color={colors.danger} accessibilityLiveRegion="polite">{answers.error || error}</Label> : null}
        {answers.error && <Button label="Retry save" variant="secondary" disabled={locked}
          onPress={() => void act(() => {}, "Could not save your answers. Try again.")} />}
        {paused ? (
          <View style={workspaceStyles.paused}>
            <Pause size={24} color={colors.muted} />
            <Label variant="heading" style={workspaceStyles.pauseTitle}>Paused</Label>
            <Label variant="muted" style={workspaceStyles.pauseHint}>The clock is stopped and your answers are saved.</Label>
            <Button label="Resume examination" style={workspaceStyles.resume} onPress={() => setPaused(false)} />
          </View>
        ) : (
          <View style={workspaceStyles.lane}>
            <View ref={questionHeading} tabIndex={-1} accessibilityLabel={`Question ${current} of ${total}: ${task.title}`} style={{ gap: 8 }}>
              <View style={workspaceStyles.progressCopy}>
                <Label variant="caption" style={[workspaceStyles.caption, workspaceStyles.stepCount]}>Question {current} of {total}</Label>
                <Label variant="caption" style={workspaceStyles.caption} accessibilityLiveRegion="polite">{saveLabel}</Label>
                {wide && <Label variant="caption" style={workspaceStyles.caption}>Review before submitting</Label>}
              </View>
              <View accessibilityRole="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current}
                style={[workspaceStyles.track, { backgroundColor: colors.mutedSurface }]}>
                <View style={[workspaceStyles.track, { backgroundColor: colors.accent, width: `${100 * current / total}%` }]} />
              </View>
            </View>
            <ExaminationTask key={task.id} task={task} questionIndex={questionIndex} response={response}
              loadAudio={(taskId) => listeningAudio({ examinationId, taskId })}
              onAudioBusy={setAudioBusy} locked={locked} navigationBusy={busy} onChange={answers.change} />
            {web && footer}
          </View>
        )}
      </ScrollView>
      {!web && footer}
      <Confirm confirmation={confirmation} close={() => setConfirmation(null)} />
    </View>
  );
}

const workspaceStyles = StyleSheet.create({
  frame: { flex: 1 },
  chrome: { borderBottomWidth: 1 },
  header: { flexDirection: "row", alignItems: "center", minHeight: 56, width: "100%", maxWidth: 1024,
    alignSelf: "center", paddingHorizontal: 16, gap: 4 },
  headerWide: { paddingHorizontal: 24 },
  title: { flex: 1, fontFamily: "Inter-SemiBold", fontSize: 14, lineHeight: 20 },
  headerAction: { width: 36, height: 36, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  caption: { fontSize: 12, lineHeight: 16 },
  stepCount: { fontVariant: ["tabular-nums"] },
  time: { marginRight: 8, fontVariant: ["tabular-nums"] },
  sections: { width: "100%", maxWidth: 768, alignSelf: "center", flexDirection: "row", paddingHorizontal: 8 },
  sectionsWide: { paddingHorizontal: 24 },
  section: { flex: 1, alignItems: "center", justifyContent: "center", gap: 4, minHeight: 56, borderBottomWidth: 2 },
  sectionWide: { flexDirection: "row", gap: 8 },
  content: { width: "100%", maxWidth: 1024, alignSelf: "center", paddingHorizontal: 16, paddingVertical: 24, gap: 12 },
  contentWide: { paddingHorizontal: 24, paddingVertical: 32 },
  lane: { width: "100%", maxWidth: 896, alignSelf: "center", gap: 24 },
  progressCopy: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  track: { height: 4, borderRadius: 2 },
  footer: { width: "100%", maxWidth: 896, alignSelf: "center", flexDirection: "row", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, gap: 8 },
  footerButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, paddingHorizontal: 12 },
  footerLabel: { fontSize: 14, lineHeight: 20, fontFamily: "Inter-Medium" },
  centered: { alignItems: "center", paddingVertical: 32, gap: 12 },
  paused: { alignItems: "center", paddingVertical: 80 },
  pauseTitle: { fontSize: 24, lineHeight: 32, marginTop: 16 },
  pauseHint: { marginTop: 8, textAlign: "center" },
  resume: { minHeight: 36, borderRadius: 8, marginTop: 24, paddingVertical: 6 },
});

const stickyFooter = { position: "sticky", bottom: 0, paddingHorizontal: 0, paddingVertical: 16 } as unknown as ViewStyle;
