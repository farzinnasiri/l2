"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import type { Term } from "@/domains/vocabulary/model";
import type { PracticeTermResult } from "@/domains/practice/client/contracts";
import { practiceTaskVariation, type PracticeTask, type PracticeTaskEvidence } from "@/domains/practice/logic";
import { PRACTICE_MODES, type PracticeMode, type PracticeScope } from "@/domains/practice/config";
import { ModeSelectionCard } from "./mode-selection-card";
import { RecallTask } from "./recall-task";
import { SentenceScrambleTask } from "./sentence-scramble-task";
import { AudioRecallTask } from "./audio-recall-task";
import { SummaryCard } from "./summary-card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/domains/identity/ui/auth-context";
import { LANGUAGES, useLanguage } from "@/domains/learning-profile/ui/language-context";
import { AnimatePresence } from "framer-motion";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Doc, Id } from "../../../../convex/_generated/dataModel";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { termFromDoc } from "@/domains/vocabulary/client/projections";
import { termIdToDocument } from "@/domains/vocabulary/client/identifiers";
import { useSoundEffects } from "@/platform/sensory/sound-effects";
import { useL2Surface } from "@/domains/l2-presence/client/presence-context";
import type { OmnipresentCoachExperience, PracticeSurfacePhase } from "@/domains/l2-presence/model";
import { useTTS } from "@/platform/audio/tts-context";
import { createWideEvent } from "@/platform/observability/wide-events";
import { toPracticeSpeechText } from "@/domains/practice/speech";
import { AdaptiveText } from "@/domains/learning-profile/ui/adaptive-text";
import { localDateContext } from "@/platform/local-date";
import { FEATURES } from "@/constants/features";

type SessionState = 'mode-selection' | 'loading' | 'active' | 'summary';
type CoachTaskState = {
    attempt?: string;
    revealed?: boolean;
    outcome?: "correct" | "incorrect";
};

export function PracticeSession() {
    const { user } = useAuth();
    const { learningProfileId, language } = useLanguage();
    const router = useRouter();
    const startPracticeSession = useMutation(api.domains.practice.interface.startSession);
    const recordPracticeResult = useMutation(api.domains.practice.interface.recordResult);
    const openLearningActivity = useMutation(api.domains.learning_plan.interface.openActivity);
    const generatePracticeTasks = useAction(api.domains.practice.actions_interface.generatePracticeTasks);
    const { playSound } = useSoundEffects();
    const { prefetch: prefetchTTS } = useTTS();
    const [today] = useState(localDateContext);
    const everydayJourney = useQuery(
        api.domains.vocabulary.everyday_journey.get,
        FEATURES.EVERYDAY_1000_ENABLED && learningProfileId
            ? { learningProfileId, localDate: today.localDate }
            : "skip",
    );

    const [state, setState] = useState<SessionState>('mode-selection');
    const [sessionSize, setSessionSize] = useState<number>(10); // Default to 10
    const [practiceMode, setPracticeMode] = useState<PracticeMode>(PRACTICE_MODES.SMART);
    const [practiceScope, setPracticeScope] = useState<PracticeScope>("all");
    const [selectedTerms, setSelectedTerms] = useState<Term[]>([]);
    const [explicitTermIds, setExplicitTermIds] = useState<Array<Id<"terms">>>([]);
    const [tasks, setTasks] = useState<PracticeTask[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [practiceSessionId, setPracticeSessionId] = useState<Id<"practiceSessions"> | null>(null);
    const [learningActivityId, setLearningActivityId] = useState<Id<"masteryMissions"> | null>(null);
    const [sessionSelection, setSessionSelection] = useState<{ terms: Doc<"terms">[]; hasTerms: boolean } | undefined>();
    const autoStartedMode = useRef<string | null>(null);
    const preparingSelectionKey = useRef<string | null>(null);
    const practiceProfileRef = useRef<string | null>(null);
    const requestVersion = useRef(0);

    const [termResults, setTermResults] = useState<PracticeTermResult[]>([]);
    const [coachTaskState, setCoachTaskState] = useState<CoachTaskState>({});
    const taskEvidenceRef = useRef(new Map<string, PracticeTaskEvidence>());
    const advancingRef = useRef(false);
    const taskStartedAtRef = useRef(0);
    const journeyCompletedRef = useRef(false);

    useEffect(() => {
        if (!learningProfileId) return;
        const nextProfileId = String(learningProfileId);
        if (practiceProfileRef.current && practiceProfileRef.current !== nextProfileId) {
            requestVersion.current += 1;
            setState('mode-selection');
            setSessionSize(10);
            setPracticeMode(PRACTICE_MODES.SMART);
            setPracticeScope("all");
            setSelectedTerms([]);
            setTasks([]);
            setCurrentIndex(0);
            setPracticeSessionId(null);
            setLearningActivityId(null);
            setExplicitTermIds([]);
            setSessionSelection(undefined);
            setTermResults([]);
            taskEvidenceRef.current.clear();
            journeyCompletedRef.current = false;
            advancingRef.current = false;
            preparingSelectionKey.current = null;
        }
        practiceProfileRef.current = nextProfileId;
    }, [learningProfileId]);

    useEffect(() => {
        if (!user || !learningProfileId || state !== 'loading') return;
        const profileId = String(learningProfileId);
        const version = requestVersion.current;
        const explicitTermsKey = explicitTermIds.join(":");
        const key = `${profileId}:${practiceMode}:${practiceScope}:${sessionSize}:${learningActivityId ?? "normal"}:${explicitTermsKey}`;
        if (preparingSelectionKey.current === key) return;
        preparingSelectionKey.current = key;
        setSessionSelection(undefined);
        void startPracticeSession({
            learningProfileId,
            sessionSize: sessionSize === 5 ? 5 : 10,
            mode: practiceMode,
            scope: practiceScope,
            ...today,
            learningActivityId: learningActivityId ?? undefined,
            termIds: explicitTermIds.length ? explicitTermIds : undefined,
        }).then((selection) => {
            if (version !== requestVersion.current || practiceProfileRef.current !== profileId) return;
            setPracticeSessionId(selection.sessionId);
            setSessionSelection({ terms: selection.terms, hasTerms: selection.hasTerms });
        }).catch((error) => {
            if (version !== requestVersion.current || practiceProfileRef.current !== profileId) return;
            toast.error(error instanceof Error ? error.message : "Failed to start practice session");
            preparingSelectionKey.current = null;
            if (explicitTermIds.length > 0) {
                setExplicitTermIds([]);
                autoStartedMode.current = null;
                router.replace("/practice");
            }
            setState('mode-selection');
        });
    }, [explicitTermIds, learningProfileId, learningActivityId, practiceMode, practiceScope, router, sessionSize, startPracticeSession, state, today, user]);

    useEffect(() => {
        if (state !== 'loading' || sessionSelection === undefined) return;

        if (sessionSelection.terms.length === 0) return;

        const selectionKey = sessionSelection.terms.map((term: Doc<"terms">) => term._id).join(":");
        if (preparingSelectionKey.current === selectionKey) return;
        preparingSelectionKey.current = selectionKey;

        const prepareSession = async () => {
            const profileId = practiceProfileRef.current;
            const version = requestVersion.current;
            const selected = sessionSelection.terms.map(termFromDoc);
            try {
                if (!practiceSessionId) throw new Error("Practice session was not created");
                const tasksWithOptions = await generatePracticeTasks({
                    sessionId: practiceSessionId,
                }) as PracticeTask[];
                if (version !== requestVersion.current || practiceProfileRef.current !== profileId) return;
                if (tasksWithOptions.length === 0) {
                    toast.error("No practice tasks could be created from these terms");
                    if (explicitTermIds.length > 0) {
                        setExplicitTermIds([]);
                        autoStartedMode.current = null;
                        router.replace("/practice");
                    }
                    setState('mode-selection');
                    return;
                }
                setSelectedTerms(selected);
                setTasks(tasksWithOptions);
                // Choosing the mode was the start decision; go straight in.
                playSound("navigation.forward");
                setState('active');
            } catch (error) {
                if (version !== requestVersion.current || practiceProfileRef.current !== profileId) return;
                toast.error(error instanceof Error ? error.message : "Failed to prepare practice session");
                if (explicitTermIds.length > 0) {
                    setExplicitTermIds([]);
                    autoStartedMode.current = null;
                    router.replace("/practice");
                }
                setState('mode-selection');
            }
        };

        prepareSession();
    }, [explicitTermIds, generatePracticeTasks, playSound, practiceSessionId, router, sessionSelection, state]);

    const handleModeSelect = useCallback((
        termCount: number,
        mode: PracticeMode,
        scope: PracticeScope = "all",
    ) => {
        requestVersion.current += 1;
        setSessionSize(termCount);
        setPracticeMode(mode);
        setPracticeScope(scope);
        setSelectedTerms([]);
        setTasks([]);
        setCurrentIndex(0);
        setTermResults([]);
        taskEvidenceRef.current.clear();
        journeyCompletedRef.current = false;
        advancingRef.current = false;
        preparingSelectionKey.current = null;
        setSessionSelection(undefined);
        setPracticeSessionId(null);
        setState('loading');
    }, []);

    useEffect(() => {
        if (!user || !learningProfileId || state !== 'mode-selection' || typeof window === "undefined") return;

        const params = new URLSearchParams(window.location.search);
        const activityId = params.get("activity") as Id<"masteryMissions"> | null;
        const mode = params.get("mode") as PracticeMode | null;
        const scope = params.get("scope") as PracticeScope | null;
        const size = Number(params.get("size"));
        const termIds = (params.get("terms") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean) as Array<Id<"terms">>;
        const validModes = Object.values(PRACTICE_MODES);

        if (scope === "everyday_1000") {
            if (!FEATURES.EVERYDAY_1000_ENABLED) {
                toast.error("Everyday 1000 is not available right now");
                router.replace("/practice");
                return;
            }
            if (everydayJourney === undefined) return;
            const journeyKey = `everyday_1000:${mode ?? PRACTICE_MODES.SMART}:${size === 5 ? 5 : 10}`;
            if (autoStartedMode.current === journeyKey) return;
            autoStartedMode.current = journeyKey;
            if (!everydayJourney) {
                toast.error("Start the Everyday 1000 Journey from Home first");
                router.replace("/practice");
                return;
            }
            handleModeSelect(
                size === 5 ? 5 : 10,
                validModes.includes(mode as PracticeMode) ? mode as PracticeMode : PRACTICE_MODES.SMART,
                "everyday_1000",
            );
            return;
        }

        if (termIds.length > 0) {
            const reviewKey = `reading-review:${termIds.join(":")}`;
            if (autoStartedMode.current === reviewKey) return;
            autoStartedMode.current = reviewKey;
            setExplicitTermIds(termIds);
            handleModeSelect(5, PRACTICE_MODES.SMART, "all");
            return;
        }

        if (activityId && autoStartedMode.current !== activityId) {
            autoStartedMode.current = activityId;
            const profileId = String(learningProfileId);
            void openLearningActivity({ learningProfileId, activityId }).then((launch) => {
                if (practiceProfileRef.current !== profileId) return;
                if (launch.kind !== "practice") throw new Error("This Activity does not open Practice");
                setLearningActivityId(activityId);
                handleModeSelect(launch.size, launch.mode, launch.scope ?? "all");
            }).catch((error) => {
                if (practiceProfileRef.current !== profileId) return;
                toast.error(error instanceof Error ? error.message : "Could not open Activity");
            });
            return;
        }

        if (!mode || !validModes.includes(mode) || autoStartedMode.current === mode) return;

        autoStartedMode.current = mode;
        handleModeSelect(size === 5 ? 5 : 10, mode, "all");
    }, [everydayJourney, handleModeSelect, learningProfileId, openLearningActivity, router, user, state]);

    const handleRestart = () => {
        requestVersion.current += 1;
        playSound("navigation.backward");
        setState('mode-selection');
        setCurrentIndex(0);
        setTermResults([]);
        taskEvidenceRef.current.clear();
        journeyCompletedRef.current = false;
        advancingRef.current = false;
        preparingSelectionKey.current = null;
        setSessionSelection(undefined);
        setPracticeSessionId(null);
        setLearningActivityId(null);
        setPracticeMode(PRACTICE_MODES.SMART);
        setPracticeScope("all");
        setExplicitTermIds([]);
        router.replace("/practice");
    };

    const handleTaskComplete = useCallback(async (evidence: PracticeTaskEvidence) => {
        if (advancingRef.current) return;
        advancingRef.current = true;

        const completedIndex = currentIndex;
        const completedTask = tasks[completedIndex];
        if (!completedTask || !practiceSessionId) {
            advancingRef.current = false;
            toast.error("This practice session is no longer available");
            throw new Error("Practice session is unavailable");
        }

        taskEvidenceRef.current.set(completedTask.id, evidence);
        createWideEvent("practice_task_complete")
            .setUser(user?.id ?? "unknown")
            .set("practice.session_id", String(practiceSessionId))
            .set("practice.task_id", completedTask.id)
            .set("practice.task_type", completedTask.type)
            .set("practice.task_variation", practiceTaskVariation(completedTask))
            .set("practice.task_success", evidence.success)
            .set("practice.task_peeked", evidence.peeked)
            .set("practice.task_options_used", evidence.usedOptions === true)
            .set("practice.task_skipped", evidence.skipped === true)
            .set("practice.task_mistakes", evidence.mistakeCount ?? 0)
            .setTiming("task", taskStartedAtRef.current > 0 ? Date.now() - taskStartedAtRef.current : 0)
            .success()
            .emit();

        try {
            let recordedResult: PracticeTermResult | null = null;
            const termTasks = tasks.filter((task) => task.term.id === completedTask.term.id);
            const completedTermTaskCount = tasks
                .slice(0, completedIndex + 1)
                .filter((task) => task.term.id === completedTask.term.id)
                .length;
            const isLastTaskForTerm = completedTermTaskCount === termTasks.length;

            if (isLastTaskForTerm) {
                const assessedEvidence = termTasks
                    .map((task) => taskEvidenceRef.current.get(task.id))
                    .filter((taskEvidence): taskEvidence is PracticeTaskEvidence => Boolean(taskEvidence && !taskEvidence.skipped));
                const cleanOutcome = assessedEvidence.length > 0 && assessedEvidence.every((taskEvidence) => (
                    taskEvidence.success === true && taskEvidence.peeked === false
                ));
                const result = await recordPracticeResult({
                    sessionId: practiceSessionId,
                    termId: termIdToDocument(completedTask.term.id),
                    outcome: cleanOutcome ? "promote" : "review",
                    needsReview: !cleanOutcome,
                });
                recordedResult = result;
                if (result.journeyCompleted) journeyCompletedRef.current = true;
                setTermResults((previous) => [
                    ...previous.filter((existing) => existing.termId !== result.termId),
                    result,
                ]);
            }

            if (completedIndex < tasks.length - 1) {
                setCurrentIndex(completedIndex + 1);
            } else {
                if (!recordedResult?.sessionCompleted) {
                    throw new Error("The practice session could not be completed. Try again.");
                }
                if (journeyCompletedRef.current) {
                    playSound("hero.milestone");
                    toast.success("Everyday 1000 Journey complete");
                } else {
                    playSound("hero.complete");
                }
                setState('summary');
            }
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not save this result. Try again.");
            throw error;
        } finally {
            advancingRef.current = false;
        }
    }, [currentIndex, tasks, practiceSessionId, recordPracticeResult, playSound, user?.id]);

    const currentTask = tasks[currentIndex] ?? null;
    const taskHeadingRef = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        setCoachTaskState({});
        taskStartedAtRef.current = Date.now();
    }, [currentTask?.id]);

    // When the answered task leaves, focus would fall to <body>. Hand it to the
    // new task's heading instead, unless the new task already took focus.
    useEffect(() => {
        if (!currentTask?.id) return;
        const timer = window.setTimeout(() => {
            const active = document.activeElement;
            if (!active || active === document.body) taskHeadingRef.current?.focus({ preventScroll: true });
        }, 450);
        return () => window.clearTimeout(timer);
    }, [currentTask?.id]);

    useEffect(() => {
        for (const task of tasks.slice(currentIndex, currentIndex + 2)) {
            const text = task.type === "audio-recall"
                ? task.audioText
                : task.term.meanings[task.meaningIndex]?.examples[task.exampleIndex]?.text.trim() || task.term.term;
            const spokenText = toPracticeSpeechText(text);
            if (spokenText) void prefetchTTS(spokenText, { languageOverride: LANGUAGES[language].label });
        }
    }, [currentIndex, language, prefetchTTS, tasks]);

    const coachExperience = useMemo<OmnipresentCoachExperience>(() => {
        const phase: PracticeSurfacePhase = state === "mode-selection" || state === "loading"
            ? "setup"
            : state;
        const surface = {
            kind: "practice" as const,
            phase,
            ...(practiceSessionId ? { practiceSessionId } : {}),
            ...(currentTask ? {
                taskId: currentTask.id,
                termId: termIdToDocument(currentTask.term.id),
                taskType: currentTask.type,
                ...coachTaskState,
            } : {}),
        };

        return {
            scopeKey: `practice:${practiceSessionId ?? "setup"}`,
            contextLabel: "Practice",
            placeholder: "Ask about this practice…",
            expression: state === "summary"
                ? "excited"
                : coachTaskState.outcome === "correct"
                ? "happy"
                : coachTaskState.outcome === "incorrect"
                    ? "confused"
                    : state === "active"
                            ? "thinking"
                            : "neutral",
            surface,
            prompts: state === "active" && currentTask ? [
                ...(!coachTaskState.revealed ? [{
                    label: "Give me a smaller hint",
                    message: "Give me a smaller hint for this Practice Task without giving away the answer.",
                    quickAction: "practice_hint" as const,
                }] : []),
                {
                    label: "Explain this task",
                    message: "Explain what this Practice Task is asking me to do.",
                    quickAction: "practice_explain",
                },
                ...(coachTaskState.outcome === "incorrect" ? [{
                    label: "Explain my miss",
                    message: "Explain what I missed in this Practice Task and how to notice it next time.",
                    quickAction: "practice_miss" as const,
                }] : []),
            ] : [
                {
                    label: "Which mode should I use?",
                    message: "Which Practice mode should I choose right now?",
                    quickAction: "practice_mode",
                },
            ],
        };
    }, [coachTaskState, currentTask, practiceSessionId, state]);

    useL2Surface(coachExperience);

    if (state === 'mode-selection') return (
        <ModeSelectionCard
            everydayEnabled={FEATURES.EVERYDAY_1000_ENABLED && Boolean(everydayJourney)}
            onSelectMode={handleModeSelect}
        />
    );

    if (state === 'loading' && sessionSelection?.terms.length === 0) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-2xl font-bold">
                    <AdaptiveText id={sessionSelection.hasTerms ? "practice.noTermsReady" : "practice.libraryEmpty"} />
                </h1>
                <p className="text-muted-foreground">
                    {sessionSelection.hasTerms
                        ? "Your terms are still in their cooldown window. Try again later."
                        : "Add some terms to your library to start practicing."}
                </p>
            </div>
            <Button
                onClick={() => router.push(sessionSelection.hasTerms ? "/home" : "/library")}
                size="lg"
                className="rounded-2xl px-8"
            >
                {sessionSelection.hasTerms ? "Back to Home" : "Go to Library"}
            </Button>
        </div>
    );

    if (state === 'loading') return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
            <Spinner className="size-10 text-primary" />
            <p className="font-medium text-muted-foreground motion-safe:animate-pulse"><AdaptiveText id="practice.preparingSession" /></p>
        </div>
    );


    if (state === 'summary') return (
        <SummaryCard
            terms={selectedTerms}
            results={termResults}
            onRestart={handleRestart}
        />
    );

    if (!currentTask) return null;

    const progress = ((currentIndex + 1) / tasks.length) * 100;

    return (
        <div className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-hidden">
            <header className="flex shrink-0 items-center gap-4 px-2 py-3">
                <Button variant="ghost" size="icon" onClick={() => router.push("/home")} className="shrink-0" aria-label="Back to Home">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div className="flex-1 space-y-1">
                    <div className="flex justify-between text-xs font-medium text-muted-foreground" aria-hidden="true">
                        <span>Progress</span>
                        <span className="tabular-nums">{currentIndex + 1} / {tasks.length}</span>
                    </div>
                    <Progress value={progress} className="h-1.5" />
                </div>
            </header>

            <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2 pb-[calc(6.75rem+env(safe-area-inset-bottom))]">
                <h2 ref={taskHeadingRef} tabIndex={-1} className="sr-only" aria-live="polite">
                    Task {currentIndex + 1} of {tasks.length}
                </h2>
                <AnimatePresence mode="wait">
                    {currentTask.type === 'context-inference' || currentTask.type === 'meaning-recall' ? (
                        <RecallTask
                            key={currentTask.id}
                            taskType={currentTask.type}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            exampleIndex={currentTask.exampleIndex}
                            options={currentTask.options}
                            onComplete={handleTaskComplete}
                            onCoachStateChange={setCoachTaskState}
                        />
                    ) : currentTask.type === 'sentence-scramble' ? (
                        <SentenceScrambleTask
                            key={currentTask.id}
                            taskId={currentTask.id}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            exampleIndex={currentTask.exampleIndex}
                            prompt={currentTask.prompt}
                            variation={currentTask.variation}
                            onComplete={handleTaskComplete}
                            onCoachStateChange={setCoachTaskState}
                        />
                    ) : currentTask.type === 'audio-recall' && currentTask.response === 'typing' ? (
                        <AudioRecallTask
                            key={currentTask.id}
                            audioText={currentTask.audioText}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            exampleIndex={currentTask.exampleIndex}
                            onComplete={handleTaskComplete}
                            onCoachStateChange={setCoachTaskState}
                        />
                    ) : currentTask.type === 'audio-recall' && currentTask.prompt ? (
                        <SentenceScrambleTask
                            key={currentTask.id}
                            taskId={currentTask.id}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            exampleIndex={currentTask.exampleIndex}
                            prompt={currentTask.prompt}
                            variation="free"
                            audioMode
                            onComplete={handleTaskComplete}
                            onCoachStateChange={setCoachTaskState}
                        />
                    ) : null}
                </AnimatePresence>
            </main>
        </div>
    );
}
