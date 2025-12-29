"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { collection, query, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Term } from "@/types";
import { PracticeSession } from "@/components/practice/practice-session";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export default function PracticePage() {
    const { user } = useAuth();
    const router = useRouter();
    const { getCollectionName } = useLanguage();
    const [loading, setLoading] = useState(true);
    const [allTerms, setAllTerms] = useState<Term[]>([]);

    useEffect(() => {
        if (!user) return;

        async function load() {
            try {
                const q = query(collection(db, "users", user!.uid, getCollectionName()));
                const snap = await getDocs(q);
                const terms = snap.docs.map(d => ({ id: d.id, ...d.data() } as Term));
                setAllTerms(terms);
            } catch (err) {
                console.error("Failed to load terms:", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [user, getCollectionName]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-4">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground animate-pulse">Initializing practice system...</p>
        </div>
    );

    if (allTerms.length === 0) return (
        <div className="flex flex-col items-center justify-center min-h-screen p-4 space-y-6">
            <div className="text-center space-y-2">
                <h1 className="text-2xl font-bold">Library is empty</h1>
                <p className="text-muted-foreground">Add some terms to your library to start practicing.</p>
            </div>
            <Button onClick={() => router.push("/")} size="lg" className="rounded-2xl px-8">
                Go to Dashboard
            </Button>
        </div>
    );

    return (
        <div className="min-h-screen bg-background p-4 flex flex-col">
            <PracticeSession allTerms={allTerms} />
        </div>
    );
}
