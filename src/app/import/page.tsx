"use client";

import { useState } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { translate } from "@/app/actions";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { useAuth } from "@/components/auth-context";
import { useLanguage } from "@/components/language-context";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ImportPage() {
    const { user } = useAuth();
    const { getCollectionName } = useLanguage();
    const [file, setFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);
    const [progress, setProgress] = useState(0);
    const [stats, setStats] = useState({ total: 0, processed: 0, failed: 0 });

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setFile(e.target.files[0]);
        }
    };

    const handleImport = () => {
        if (!file || !user) return;
        setImporting(true);
        setStats({ total: 0, processed: 0, failed: 0 });

        Papa.parse(file, {
            header: true,
            skipEmptyLines: true,
            complete: async (results) => {
                const data = results.data as { term: string; phrase?: string }[];
                setStats(s => ({ ...s, total: data.length }));

                // Process in chunks (Parallel Processing for Paid Tier)
                const CHUNK_SIZE = 10;
                for (let i = 0; i < data.length; i += CHUNK_SIZE) {
                    const chunk = data.slice(i, i + CHUNK_SIZE);

                    await Promise.all(chunk.map(async (row) => {
                        const termStr = row.term;
                        const phraseStr = row.phrase || "";

                        if (!termStr || termStr === 'term') return;

                        try {
                            const collectionName = getCollectionName();
                            const translation = await translate(termStr, phraseStr);

                            await addDoc(collection(db, "users", user.uid, collectionName), {
                                uid: user.uid,
                                term: termStr,
                                termTranslation: translation.termTranslation,
                                contextPhrase: phraseStr,
                                contextTranslation: translation.contextTranslation,
                                notes: "Imported from CSV",
                                status: 0,
                                reviewCount: 0,
                                lastReviewedAt: null,
                                createdAt: serverTimestamp(),
                                updatedAt: serverTimestamp(),
                            });
                            setStats(s => ({ ...s, processed: s.processed + 1 }));
                        } catch (err) {
                            console.error("Failed to import", termStr, err);
                            setStats(s => ({ ...s, failed: s.failed + 1 }));
                        }
                    }));

                    setProgress(Math.min(((i + CHUNK_SIZE) / data.length) * 100, 100));
                }


                setImporting(false);
                toast.success("Import complete!");
            },
            error: (err) => {
                toast.error("CSV Parse Error");
                console.error(err);
                setImporting(false);
            }
        });
    };

    return (
        <div className="container max-w-md mx-auto p-6 min-h-screen">
            <Card>
                <CardHeader>
                    <CardTitle>Import Terms from CSV</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid w-full max-w-sm items-center gap-1.5">
                        <Input type="file" accept=".csv" onChange={handleFileChange} disabled={importing} />
                        <p className="text-xs text-muted-foreground">Format: term, phrase</p>
                    </div>

                    {importing && (
                        <div className="space-y-2">
                            <Progress value={progress} />
                            <p className="text-sm text-center">{stats.processed} / {stats.total} (Failed: {stats.failed})</p>
                        </div>
                    )}

                    <Button onClick={handleImport} disabled={importing || !file || !user} className="w-full">
                        {importing ? "Importing..." : "Start Import"}
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
