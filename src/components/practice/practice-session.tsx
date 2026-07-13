"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Term } from "@/types";
import { PracticeTask } from "@/lib/practice-logic";
import { PRACTICE_MODES, PracticeMode } from "@/constants/practice-config";
import { ModeSelectionCard } from "./mode-selection-card";
import { IntroCard } from "./intro-card";
import { ContextInferenceTask } from "./context-inference-task";
import { SentenceScrambleTask } from "./sentence-scramble-task";
import { SummaryCard } from "./summary-card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { AnimatePresence } from "framer-motion";
import { createWideEvent } from "@/lib/wide-events";
import { useAction, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Doc, Id } from "../../../convex/_generated/dataModel";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { termFromDoc } from "@/lib/convex-mappers";
import { useSoundEffects } from "@/components/sound-effects-provider";

type SessionState = 'mode-selection' | 'loading' | 'intro' | 'active' | 'summary';

export function PracticeSession() {
    const { user } = useAuth();
    const { language } = useLanguage();
    const router = useRouter();
    const startPracticeSession = useMutation(api.practice.startSession);
    const recordPracticeResult = useMutation(api.practice.recordResult);
    const openMission = useMutation(api.mastery.openMission);
    const generatePracticeTasks = useAction(api.practiceActions.generatePracticeTasks);
    const { playSound } = useSoundEffects();

    const [state, setState] = useState<SessionState>('mode-selection');
    const [sessionSize, setSessionSize] = useState<number>(10); // Default to 10
    const [practiceMode, setPracticeMode] = useState<PracticeMode>(PRACTICE_MODES.SMART);
    const [selectedTerms, setSelectedTerms] = useState<Term[]>([]);
    const [tasks, setTasks] = useState<PracticeTask[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [practiceSessionId, setPracticeSessionId] = useState<Id<"practiceSessions"> | null>(null);
    const [masteryMissionId, setMasteryMissionId] = useState<Id<"masteryMissions"> | null>(null);
    const [sessionSelection, setSessionSelection] = useState<{ terms: Doc<"terms">[]; hasTerms: boolean } | undefined>();
    const autoStartedMode = useRef<string | null>(null);
    const preparingSelectionKey = useRef<string | null>(null);

    // Result tracking
    const [promotedIds, setPromotedIds] = useState<string[]>([]);
    const [toughIds, setToughIds] = useState<string[]>([]);
    const [peekedTasks, setPeekedTasks] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (!user || state !== 'loading') return;
        const key = `${practiceMode}:${sessionSize}:${masteryMissionId ?? "normal"}`;
        if (preparingSelectionKey.current === key) return;
        preparingSelectionKey.current = key;
        setSessionSelection(undefined);
        void startPracticeSession({
            language,
            sessionSize: sessionSize === 5 ? 5 : 10,
            mode: practiceMode,
            masteryMissionId: masteryMissionId ?? undefined,
        }).then((selection) => {
            setPracticeSessionId(selection.sessionId);
            setSessionSelection({ terms: selection.terms, hasTerms: selection.hasTerms });
        }).catch((error) => {
            console.error("Failed to start practice session", error);
            toast.error("Failed to start practice session");
            preparingSelectionKey.current = null;
            setState('mode-selection');
        });
    }, [language, masteryMissionId, practiceMode, sessionSize, startPracticeSession, state, user]);

    useEffect(() => {
        if (state !== 'loading' || sessionSelection === undefined) return;

        if (sessionSelection.terms.length === 0) return;

        const selectionKey = sessionSelection.terms.map((term: Doc<"terms">) => term._id).join(":");
        if (preparingSelectionKey.current === selectionKey) return;
        preparingSelectionKey.current = selectionKey;

        const prepareSession = async () => {
            const selected = sessionSelection.terms.map(termFromDoc);
            try {
                const tasksWithOptions = await generatePracticeTasks({
                    termIds: sessionSelection.terms.map((term: Doc<"terms">) => term._id),
                    language,
                }) as PracticeTask[];
                if (tasksWithOptions.length === 0) {
                    toast.error("No practice tasks could be created from these terms");
                    setState('mode-selection');
                    return;
                }
                setSelectedTerms(selected);
                setTasks(tasksWithOptions);
                setState('intro');
            } catch (error) {
                console.error("Failed to prepare practice session", error);
                toast.error("Failed to prepare practice session");
                setState('mode-selection');
            }
        };

        prepareSession();
    }, [generatePracticeTasks, language, sessionSelection, state]);

    const handleModeSelect = useCallback((termCount: number, mode: PracticeMode) => {
        playSound("ui.tap");
        setSessionSize(termCount);
        setPracticeMode(mode);
        setSelectedTerms([]);
        setTasks([]);
        setCurrentIndex(0);
        setPromotedIds([]);
        setToughIds([]);
        setPeekedTasks(new Set());
        preparingSelectionKey.current = null;
        setSessionSelection(undefined);
        setPracticeSessionId(null);
        setState('loading');
    }, [playSound]);

    useEffect(() => {
        if (!user || state !== 'mode-selection' || typeof window === "undefined") return;

        const params = new URLSearchParams(window.location.search);
        const missionId = params.get("mission") as Id<"masteryMissions"> | null;
        const mode = params.get("mode") as PracticeMode | null;
        const size = Number(params.get("size"));
        const validModes = Object.values(PRACTICE_MODES);

        if (missionId && autoStartedMode.current !== missionId) {
            autoStartedMode.current = missionId;
            void openMission({ missionId }).then((launch) => {
                if (launch.kind !== "practice") throw new Error("This Mission does not open Practice");
                setMasteryMissionId(missionId);
                handleModeSelect(launch.size, launch.mode);
            }).catch((error) => {
                toast.error(error instanceof Error ? error.message : "Could not open Mission");
            });
            return;
        }

        if (!mode || !validModes.includes(mode) || autoStartedMode.current === mode) return;

        autoStartedMode.current = mode;
        handleModeSelect(size === 5 ? 5 : 10, mode);
    }, [handleModeSelect, openMission, user, state]);

    const handleStart = () => {
        playSound("ui.tap");
        setState('active');
    };

    const handleRestart = () => {
        playSound("ui.tap");
        setState('mode-selection');
        setCurrentIndex(0);
        setPromotedIds([]);
        setToughIds([]);
        setPeekedTasks(new Set());
        preparingSelectionKey.current = null;
        setSessionSelection(undefined);
        setPracticeSessionId(null);
        setMasteryMissionId(null);
        setPracticeMode(PRACTICE_MODES.SMART);
    };

    const handleTaskComplete = useCallback(async (success: boolean, peeked?: boolean) => {
        const currentTask = tasks[currentIndex];
        const term = currentTask.term;

        if (peeked) {
            setPeekedTasks(prev => new Set(prev).add(currentTask.id));
        }

        if (!success || peeked) {
            setToughIds(prev => Array.from(new Set([...prev, term.id])));
        }

        const termTasks = tasks.filter(t => t.term.id === term.id);
        const isLastTaskForTerm = tasks.slice(0, currentIndex + 1).filter(t => t.term.id === term.id).length === termTasks.length;

        if (isLastTaskForTerm) {
            const hasFailedAny = toughIds.includes(term.id) || !success || (peeked === true);

            if (!hasFailedAny && !promotedIds.includes(term.id)) {
                setPromotedIds(prev => [...prev, term.id]);
                if (user && practiceSessionId) {
                    await recordPracticeResult({
                        sessionId: practiceSessionId,
                        termId: term.id as Id<"terms">,
                        outcome: "promote",
                        difficult: false,
                    });
                }
            } else {
                if (user && practiceSessionId) {
                    await recordPracticeResult({
                        sessionId: practiceSessionId,
                        termId: term.id as Id<"terms">,
                        outcome: "review",
                        difficult: true,
                    });
                }
            }
        }

        if (currentIndex < tasks.length - 1) {
            setCurrentIndex(prev => prev + 1);
        } else {
            // Log practice session complete event
            createWideEvent('practice_session_complete')
                .setUser(user?.uid || 'anonymous')
                .set('practice.session_size', sessionSize)
                .set('practice.terms_count', selectedTerms.length)
                .set('practice.tasks_completed', tasks.length)
                .set('practice.promoted_count', promotedIds.length)
                .set('practice.tough_count', toughIds.length)
                .set('practice.peek_count', peekedTasks.size)
                .success()
                .emit();

            playSound("session.complete");
            setState('summary');
        }
    }, [currentIndex, tasks, toughIds, promotedIds, user, practiceSessionId, recordPracticeResult, sessionSize, selectedTerms, peekedTasks, playSound]);

    if (state === 'mode-selection') return <ModeSelectionCard onSelectMode={handleModeSelect} />;

    if (state === 'loading' && sessionSelection?.terms.length === 0) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-2xl font-bold">
                    {sessionSelection.hasTerms ? "No terms ready" : "Library is empty"}
                </h1>
                <p className="text-muted-foreground">
                    {sessionSelection.hasTerms
                        ? "Your terms are still in their cooldown window. Try again later."
                        : "Add some terms to your library to start practicing."}
                </p>
            </div>
            <Button onClick={() => router.push("/")} size="lg" className="rounded-2xl px-8">
                Go to Dashboard
            </Button>
        </div>
    );

    if (state === 'loading') return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
            <Spinner className="size-10 text-primary" />
            <p className="text-muted-foreground animate-pulse font-medium">Preparing your session...</p>
        </div>
    );

    if (state === 'intro') return <IntroCard terms={selectedTerms} onStart={handleStart} />;

    if (state === 'summary') return (
        <SummaryCard
            terms={selectedTerms}
            promotedIds={promotedIds}
            toughIds={toughIds}
            onRestart={handleRestart}
        />
    );

    const currentTask = tasks[currentIndex];
    const progress = (currentIndex / tasks.length) * 100;

    return (
        <div className="flex flex-col h-full w-full max-w-lg mx-auto overflow-hidden">
            <header className="flex items-center gap-4 py-4 px-2">
                <Button variant="ghost" size="icon" onClick={() => router.push("/")} className="shrink-0">
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <div className="flex-1 space-y-1">
                    <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        <span>Progress</span>
                        <span>{currentIndex + 1} / {tasks.length}</span>
                    </div>
                    <Progress value={progress} className="h-1.5" />
                </div>
            </header>

            <main className="relative flex min-h-[calc(100dvh-9rem)] flex-1 items-center overflow-y-auto px-2 pb-24">
                <AnimatePresence mode="wait">
                    {currentTask.type === 'context-inference' ? (
                        <ContextInferenceTask
                            key={currentTask.id}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            options={currentTask.options}
                            onComplete={handleTaskComplete}
                        />
                    ) : (
                        <SentenceScrambleTask
                            key={currentTask.id}
                            term={currentTask.term}
                            meaningIndex={currentTask.meaningIndex}
                            onComplete={handleTaskComplete}
                        />
                    )}
                </AnimatePresence>
            </main>
        </div>
    );
}
