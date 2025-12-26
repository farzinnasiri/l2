"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { collection, query, getDocs, doc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Check, X } from "lucide-react";
import { useRouter } from "next/navigation";

export default function PracticePage() {
    const { user } = useAuth();
    const router = useRouter();
    const { getCollectionName } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [queue, setQueue] = useState<Term[]>([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [showAnswer, setShowAnswer] = useState(false);
    const [completed, setCompleted] = useState(false);

    // Config
    const N = 10;

    useEffect(() => {
        if (!user) return;

        async function load() {
            const q = query(collection(db, "users", user!.uid, getCollectionName()));
            const snap = await getDocs(q);
            const now = new Date();

            const allTerms = snap.docs.map(d => ({ id: d.id, ...d.data() } as Term));

            // Calculate scores
            const scored = allTerms.map(t => {
                let daysSince = 30;
                if (t.lastReviewedAt) {
                    // Handle Firestore Timestamp or Date safely
                    const date = (t.lastReviewedAt as any).toDate ? (t.lastReviewedAt as any).toDate() : new Date(t.lastReviewedAt as any);
                    daysSince = (now.getTime() - date.getTime()) / (1000 * 3600 * 24);
                }

                // score = (4 - status)*10 + max(0, 10 - reviewCount)*3 + days_since
                const s1 = (4 - t.status) * 10;
                const s2 = Math.max(0, 10 - t.reviewCount) * 3;
                const score = s1 + s2 + daysSince; // Add random tie-breaker if needed
                return { ...t, score: score + Math.random() };
            });

            // Sort desc
            scored.sort((a, b) => b.score - a.score);

            setQueue(scored.slice(0, N));
            setLoading(false);
        }
        load();
    }, [user, getCollectionName]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (loading || completed) return;
            if (!showAnswer) {
                if (e.code === "Space" || e.code === "Enter") {
                    e.preventDefault();
                    setShowAnswer(true);
                }
                return;
            }
            if (e.code === "ArrowLeft") handleRate(false);
            if (e.code === "ArrowRight") handleRate(true);
        }
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [loading, completed, showAnswer, currentIndex, queue]);

    const handleRate = async (known: boolean) => {
        if (!user) return;
        const currentTerm = queue[currentIndex];

        const newStatus = known
            ? Math.min(4, currentTerm.status + 1)
            : Math.max(0, currentTerm.status - 1);

        const update = {
            status: newStatus,
            reviewCount: currentTerm.reviewCount + 1,
            lastReviewedAt: serverTimestamp()
        };

        // Fire and forget update
        updateDoc(doc(db, "users", user.uid, getCollectionName(), currentTerm.id), update);

        if (currentIndex >= queue.length - 1) {
            setCompleted(true);
        } else {
            setCurrentIndex(prev => prev + 1);
            setShowAnswer(false);
        }
    }

    if (loading) return <div className="flex h-screen items-center justify-center">Loading practice session...</div>;

    if (queue.length === 0) return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4">
            <p className="mb-4 text-lg">No terms to practice yet!</p>
            <Button onClick={() => router.push("/")}>Go Back</Button>
        </div>
    );

    if (completed) return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-4">
            <h1 className="text-2xl font-bold">Session Complete!</h1>
            <p>You reviewed {queue.length} terms.</p>
            <div className="flex gap-4">
                <Button onClick={() => router.push("/")}>Back to Library</Button>
                <Button variant="outline" onClick={() => window.location.reload()}>Practice Again</Button>
            </div>
        </div>
    )

    const term = queue[currentIndex];
    const progress = ((currentIndex) / queue.length) * 100;

    return (
        <div className="flex flex-col min-h-screen max-w-md mx-auto p-4 bg-background">
            <header className="flex items-center mb-6">
                <Button variant="ghost" size="icon" onClick={() => router.push("/")}>
                    <ArrowLeft className="h-5 w-5" />
                </Button>
                <Progress value={progress} className="flex-1 mx-4 h-2" />
                <span className="text-sm font-medium whitespace-nowrap">{currentIndex + 1} / {queue.length}</span>
            </header>

            <main className="flex-1 flex flex-col justify-center pb-20">
                <Card className="min-h-[350px] flex flex-col justify-center items-center p-6 text-center shadow-lg border-2">
                    <div className="mb-8 w-full">
                        <h2 className="text-3xl font-bold mb-6 break-words">{term.term}</h2>

                        {showAnswer && (
                            <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-4">
                                {/* Show all meanings */}
                                {term.meanings?.map((meaning, idx) => (
                                    <div key={idx} className="space-y-2">
                                        <div className="text-xl text-primary font-medium">
                                            {meaning.translation}
                                            {meaning.grammaticalContext && (
                                                <span className="ml-2 text-sm text-muted-foreground font-normal">
                                                    ({meaning.grammaticalContext})
                                                </span>
                                            )}
                                        </div>

                                        {meaning.contextPhrase && (
                                            <div className="text-muted-foreground p-3 bg-secondary/30 rounded-lg text-sm italic">
                                                "{meaning.contextPhrase}"
                                                {meaning.contextTranslation && (
                                                    <div className="not-italic mt-1 text-primary/80 font-medium">
                                                        {meaning.contextTranslation}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {term.notes && (
                                    <div className="text-xs text-muted-foreground mt-4 border-t pt-2 w-full text-left">
                                        <strong>Notes:</strong> {term.notes}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {!showAnswer && (
                        <Button variant="secondary" className="w-full max-w-xs" onClick={() => setShowAnswer(true)}>
                            Show Answer
                        </Button>
                    )}
                </Card>
            </main>

            {showAnswer && (
                <div className="grid grid-cols-2 gap-4 pb-6">
                    <Button
                        variant="destructive"
                        size="lg"
                        className="h-16 text-lg shadow-sm"
                        onClick={() => handleRate(false)}
                    >
                        <X className="mr-2 h-5 w-5" />
                        Didn&apos;t know
                    </Button>
                    <Button
                        variant="default"
                        size="lg"
                        className="h-16 text-lg bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                        onClick={() => handleRate(true)}
                    >
                        <Check className="mr-2 h-5 w-5" />
                        Knew it
                    </Button>
                </div>
            )}

            <div className="fixed bottom-2 left-0 w-full text-center text-[10px] text-muted-foreground opacity-30 pointer-events-none">
                Space to show • Left/Right to rate
            </div>
        </div>
    )
}
