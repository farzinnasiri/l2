"use client";

import { useEffect, useState, useCallback } from "react";
import { Term, TermMeaning } from "@/types";
import { PracticeTask, selectSessionTerms, generateTasksWithOptions } from "@/lib/practice-logic";
import { PRACTICE_MODES, PracticeMode } from "@/constants/practice-config";
import { ModeSelectionCard } from "./mode-selection-card";
import { IntroCard } from "./intro-card";
import { ContextInferenceTask } from "./context-inference-task";
import { SentenceScrambleTask } from "./sentence-scramble-task";
import { SummaryCard } from "./summary-card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Volume2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { AnimatePresence, motion } from "framer-motion";
import { createWideEvent } from "@/lib/wide-events";

interface PracticeSessionProps {
    allTerms: Term[];
}

type SessionState = 'mode-selection' | 'loading' | 'intro' | 'active' | 'summary';

export function PracticeSession({ allTerms }: PracticeSessionProps) {
    const { user } = useAuth();
    const router = useRouter();
    const { getCollectionName } = useLanguage();

    const [state, setState] = useState<SessionState>('mode-selection');
    const [sessionSize, setSessionSize] = useState<number>(10); // Default to 10
    const [practiceMode, setPracticeMode] = useState<PracticeMode>(PRACTICE_MODES.SMART);
    const [selectedTerms, setSelectedTerms] = useState<Term[]>([]);
    const [tasks, setTasks] = useState<PracticeTask[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);

    // Result tracking
    const [promotedIds, setPromotedIds] = useState<string[]>([]);
    const [toughIds, setToughIds] = useState<string[]>([]);
    const [peekedTasks, setPeekedTasks] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (allTerms.length > 0 && state === 'loading') {
            const prepareSession = async () => {
                const selected = selectSessionTerms(allTerms, sessionSize, practiceMode);
                setSelectedTerms(selected);
                // Generate tasks with pre-generated options for context-inference
                const tasksWithOptions = await generateTasksWithOptions(selected);
                setTasks(tasksWithOptions);
                setState('intro');
            };
            prepareSession();
        }
    }, [allTerms, state, sessionSize, practiceMode]);

    const handleModeSelect = (termCount: number, mode: PracticeMode) => {
        setSessionSize(termCount);
        setPracticeMode(mode);
        setState('loading');
    };

    const handleStart = () => setState('active');

    const handleRestart = () => {
        setState('mode-selection');
        setCurrentIndex(0);
        setPromotedIds([]);
        setToughIds([]);
        setPeekedTasks(new Set());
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

        // Logic to update term in Firestore
        // We only update the level after the LAST task for that term?
        // Or we update progress incrementally.
        // The prompt says: "20 Tasks (10 terms, each tested twice)"
        // If they fail any of the twice, it's a "tough one".
        // If they succeed both without peeking, it's "promoted".

        const termTasks = tasks.filter(t => t.term.id === term.id);
        const isLastTaskForTerm = tasks.slice(0, currentIndex + 1).filter(t => t.term.id === term.id).length === termTasks.length;

        if (isLastTaskForTerm) {
            const allTasksForTerm = tasks.filter(t => t.term.id === term.id);
            const myTasksIndices = tasks.map((t, i) => t.term.id === term.id ? i : -1).filter(i => i !== -1);

            // This is getting complex. Let's simplify:
            // Update Firestore on every task for meta tracking, but level up only at the end.
            // For now, let's just do a simple promotion if it's the last task.

            const hasFailedAny = toughIds.includes(term.id) || !success || (peeked === true);

            if (!hasFailedAny && !promotedIds.includes(term.id)) {
                setPromotedIds(prev => [...prev, term.id]);
                // Level Up
                if (user) {
                    const newStatus = Math.min(4, term.status + 1);
                    await updateDoc(doc(db, "users", user.uid, getCollectionName(), term.id), {
                        status: newStatus,
                        reviewCount: term.reviewCount + 1,
                        lastReviewedAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
            } else {
                // Just update review count and last reviewed
                if (user) {
                    await updateDoc(doc(db, "users", user.uid, getCollectionName(), term.id), {
                        reviewCount: term.reviewCount + 1,
                        lastReviewedAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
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

            setState('summary');
        }
    }, [currentIndex, tasks, toughIds, promotedIds, user, getCollectionName, sessionSize, selectedTerms, peekedTasks]);

    if (state === 'mode-selection') return <ModeSelectionCard onSelectMode={handleModeSelect} />;

    if (state === 'loading') return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
            <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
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

            <main className="flex-1 relative mt-4 overflow-y-auto px-2 pb-20">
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
                            onComplete={(success) => handleTaskComplete(success)}
                        />
                    )}
                </AnimatePresence>
            </main>
        </div>
    );
}
