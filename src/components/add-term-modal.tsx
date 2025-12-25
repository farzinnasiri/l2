"use client";

import { useState } from "react";
import { useLanguage } from "@/components/language-context";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Loader2 } from "lucide-react";
import { translate } from "@/app/actions";
import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { toast } from "sonner";

export function AddTermModal({ uid }: { uid: string }) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [term, setTerm] = useState("");
    const [context, setContext] = useState("");
    const [notes, setNotes] = useState("");
    const [status, setStatus] = useState("0");

    const { getCollectionName } = useLanguage();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!term) return;

        setLoading(true);
        try {
            const translation = await translate(term, context);

            await addDoc(collection(db, "users", uid, getCollectionName()), {
                uid,
                term,
                termTranslation: translation.termTranslation,
                contextPhrase: context,
                contextTranslation: translation.contextTranslation,
                notes,
                status: parseInt(status),
                reviewCount: 0,
                lastReviewedAt: null,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
            });

            toast.success("Term added!");
            setOpen(false);
            setTerm("");
            setContext("");
            setNotes("");
            setStatus("0");
        } catch (error) {
            console.error(error);
            toast.error("Failed to add term. Check API Key or try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="icon" className="h-14 w-14 rounded-full shadow-lg">
                    <Plus className="h-6 w-6" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Add New Term</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="term">Term</Label>
                        <Input
                            id="term"
                            value={term}
                            onChange={e => setTerm(e.target.value)}
                            placeholder="e.g. Bonjour"
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="context">Context Phrase (Optional)</Label>
                        <Input
                            id="context"
                            value={context}
                            onChange={e => setContext(e.target.value)}
                            placeholder="e.g. Bonjour, ça va?"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Textarea
                            id="notes"
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            placeholder="Grammar, usage notes..."
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Initial Status (0-4)</Label>
                        <Tabs value={status} onValueChange={setStatus} className="w-full">
                            <TabsList className="grid w-full grid-cols-5">
                                <TabsTrigger value="0">0</TabsTrigger>
                                <TabsTrigger value="1">1</TabsTrigger>
                                <TabsTrigger value="2">2</TabsTrigger>
                                <TabsTrigger value="3">3</TabsTrigger>
                                <TabsTrigger value="4">4</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </div>
                    <Button type="submit" className="w-full" disabled={loading}>
                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        Add Term
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
