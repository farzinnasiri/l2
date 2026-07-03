"use client";

import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { PracticeSession } from "@/components/practice/practice-session";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { termFromDoc } from "@/lib/convex-mappers";

export default function PracticePage() {
    const { user } = useAuth();
    const router = useRouter();
    const { language } = useLanguage();
    const termDocs = useQuery(api.terms.list, user ? {
        language,
        sortBy: "createdAt",
        sortDir: "desc",
    } : "skip");
    const allTerms = (termDocs ?? []).map(termFromDoc);

    if (termDocs === undefined) return (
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
